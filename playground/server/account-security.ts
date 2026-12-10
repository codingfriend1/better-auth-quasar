/**
 * A reference Better Auth plugin for the passkey-only flow that the extension's
 * screens expect. The playground runs it so the flow can be tried and tested;
 * your own server (for example Hono Startup) should carry its own copy.
 *
 * It adds:
 * - account states on the user: pending (sign-up not finished), active, recovery_review,
 *   recovery_approved, needs_reset (an older account with no passkey)
 * - a backup code per user, stored only as a keyed one-way hash
 * - account recovery: email code, backup code, a review wait, then a team member
 *   approves and an Account Security Reset code is emailed
 * - scheduled account deletion (after a failed recovery, on a date the user picks,
 *   or after a long time without signing in)
 * - hooks that keep passcode sign-in for new accounts only, keep every account at
 *   two passkeys or more, and stop social providers from signing in to existing accounts
 *
 * Better Auth has no scheduler: call `runAccountMaintenance(auth)` from a cron job.
 */
import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getSessionFromCtx,
  sessionMiddleware
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";

export interface AccountSecurityOptions {
  /** Address of the Quasar app, for links in emails. */
  appURL: string;
  /** Sends one email. */
  sendEmail: (message: {
    to: string;
    subject: string;
    text: string;
  }) => Promise<void> | void;
  /** A server-only secret for hashing codes. Keep it out of the database. */
  codePepper: string;
  /** Told when a recovery request is filed and when it can be reviewed. */
  notifyReviewers?: (request: RecoveryRequest & { email: string }) => unknown;
  /** Ends the user's subscription, now or at the given date. Called before any deletion. */
  cancelSubscription?: (
    user: StoredUser,
    when: { at: "now" | Date }
  ) => Promise<void> | void;
  /** Accounts with an active subscription are never deleted for inactivity. */
  hasActiveSubscription?: (user: StoredUser) => Promise<boolean> | boolean;
  /** Who may review recovery requests. Default: users with the admin role. */
  isReviewer?: (user: StoredUser) => boolean;
  /** Shortest wait before a recovery request can be approved. Default: 7 days. */
  reviewDelayDays?: number;
  /** How long an emailed Account Security Reset code works. Default: 7 days. */
  resetCodeValidDays?: number;
  /** Days between a failed recovery and automatic deletion. Default: 60. */
  deletionGraceDays?: number;
  /** Delete accounts not signed in to for this long. Default: 2 years. false turns it off. */
  inactivity?: { deleteAfterDays: number; warningDays: number } | false;
  /** How far ahead users may schedule their own deletion. Default: 365 days. */
  maxScheduledDeletionDays?: number;
  /** Unfinished sign-ups are deleted after this long. Default: 60 minutes. */
  pendingSignupMinutes?: number;
  /** A session counts as fresh this long after a passkey check. Default: 10 minutes. */
  freshMinutes?: number;
}

export type AccountStatus =
  | "pending"
  | "active"
  | "recovery_review"
  | "recovery_approved"
  | "needs_reset";

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role?: string | null;
  createdAt: Date;
  accountStatus?: AccountStatus | null;
  deleteAfter?: Date | null;
  deletionReason?: "recovery_failed" | "inactive" | "user_requested" | null;
  backupCodeCreatedAt?: Date | null;
  lastSignInAt?: Date | null;
}

export interface RecoveryRequest {
  id: string;
  userId: string;
  status:
    | "awaiting_review"
    | "approved"
    | "denied"
    | "redeemed"
    | "cancelled"
    | "expired";
  createdAt: Date;
  reviewableAt: Date;
  reviewedAt?: Date | null;
  reviewedBy?: string | null;
  resetCodeHash?: string | null;
  resetCodeExpiresAt?: Date | null;
  resetAttempts?: number | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

const DAY = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 5;
/** No 0/O, 1/I/L: easy to read back from paper. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Error codes the extension has messages for. */
const fail = (status: "BAD_REQUEST" | "FORBIDDEN", code: string) =>
  new APIError(status, { code, message: code });

export function accountSecurity(options: AccountSecurityOptions) {
  const reviewDelay = (options.reviewDelayDays ?? 7) * DAY;
  const resetValid = (options.resetCodeValidDays ?? 7) * DAY;
  const grace = (options.deletionGraceDays ?? 60) * DAY;
  const freshFor = (options.freshMinutes ?? 10) * 60 * 1000;
  const maxScheduled = (options.maxScheduledDeletionDays ?? 365) * DAY;
  const isReviewer =
    options.isReviewer ??
    ((user: StoredUser) =>
      String(user.role ?? "")
        .split(",")
        .map(r => r.trim())
        .includes("admin"));
  const send = (to: string, subject: string, text: string) =>
    Promise.resolve(options.sendEmail({ to, subject, text })).catch(error =>
      console.error("[account-security] email failed", error)
    );

  // ── Codes ────────────────────────────────────────────────────────────────

  /** XXXX-XXXX-XXXX-XXXX from 31 symbols: about 79 bits. */
  function newCode(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    let code = "";
    for (const byte of bytes) {
      // 31 * 8 = 248: rejecting 248..255 keeps every symbol equally likely
      let value = byte;
      while (value >= 248)
        value = crypto.getRandomValues(new Uint8Array(1))[0]!;
      code += ALPHABET[value % 31];
    }
    return code.match(/.{4}/g)!.join("-");
  }

  /** "abcd efgh-..." and "ABCDEFGH..." are the same code. */
  const normalize = (code: string) =>
    code.toUpperCase().replace(/[^A-Z0-9]/g, "");

  /** HMAC-SHA-256 with a server-only pepper. Codes are long and random, so a fast keyed hash is enough. */
  async function hashCode(code: string): Promise<string> {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(options.codePepper),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const mac = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(normalize(code))
    );
    return Buffer.from(mac).toString("base64url");
  }

  /** Compares in constant time. */
  async function matches(code: string, hash: string | null | undefined) {
    if (!hash) return false;
    const a = new TextEncoder().encode(await hashCode(code));
    const b = new TextEncoder().encode(hash);
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
    return diff === 0;
  }

  /** A 6-digit code, for the recovery email. */
  function sixDigits(): string {
    const value = crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
    return value.toString().padStart(6, "0");
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  type Ctx = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];
  type Ctx2 = { context: Ctx["context"] };

  const recoveryId = (email: string) => `account-recovery-${email}`;

  async function countPasskeys(ctx: Ctx2, userId: string) {
    return ctx.context.adapter.count({
      model: "passkey",
      where: [{ field: "userId", value: userId }]
    });
  }

  async function findUser(ctx: Ctx2, email: string) {
    const found = await ctx.context.internalAdapter.findUserByEmail(
      email.trim().toLowerCase()
    );
    return (found?.user as StoredUser | undefined) ?? null;
  }

  const update = (ctx: Ctx2, userId: string, data: Partial<StoredUser>) =>
    ctx.context.internalAdapter.updateUser(userId, data as never);

  /** Removes the user and everything that belongs to them. */
  async function deleteEverything(ctx: Ctx2, user: StoredUser) {
    await options.cancelSubscription?.(user, { at: "now" });
    const where = [{ field: "userId", value: user.id }];
    for (const model of ["passkey", "backupCode", "recoveryRequest"])
      await ctx.context.adapter.deleteMany({ model, where });
    await ctx.context.internalAdapter.deleteUserSessions(user.id);
    await ctx.context.internalAdapter.deleteUser(user.id);
  }

  /**
   * Checks the 6-digit recovery email code. Wrong guesses count against it.
   * `consume` removes it once the whole step has succeeded.
   */
  async function checkEmailCode(
    ctx: Ctx2,
    email: string,
    code: string
  ): Promise<{ backupAttempts: number }> {
    const record = await ctx.context.internalAdapter.findVerificationValue(
      recoveryId(email)
    );
    if (!record) throw fail("BAD_REQUEST", "INVALID_OTP");
    if (record.expiresAt < new Date()) throw fail("BAD_REQUEST", "OTP_EXPIRED");
    const state = JSON.parse(record.value) as {
      hash: string;
      attempts: number;
      backupAttempts: number;
    };
    if (state.attempts >= MAX_ATTEMPTS)
      throw fail("FORBIDDEN", "TOO_MANY_ATTEMPTS");
    if (!(await matches(code, state.hash))) {
      state.attempts += 1;
      await ctx.context.internalAdapter.updateVerificationByIdentifier(
        recoveryId(email),
        { value: JSON.stringify(state) }
      );
      throw fail("BAD_REQUEST", "INVALID_OTP");
    }
    return { backupAttempts: state.backupAttempts };
  }

  async function countBackupAttempt(ctx: Ctx2, email: string) {
    const record = await ctx.context.internalAdapter.findVerificationValue(
      recoveryId(email)
    );
    if (!record) return;
    const state = JSON.parse(record.value);
    state.backupAttempts += 1;
    await ctx.context.internalAdapter.updateVerificationByIdentifier(
      recoveryId(email),
      { value: JSON.stringify(state) }
    );
  }

  function isFresh(session: { createdAt: Date }) {
    return Date.now() - new Date(session.createdAt).getTime() < freshFor;
  }

  async function emailResetCode(
    ctx: Ctx2,
    user: StoredUser,
    request: RecoveryRequest
  ) {
    const code = newCode();
    const expiresAt = new Date(Date.now() + resetValid);
    await ctx.context.adapter.update({
      model: "recoveryRequest",
      where: [{ field: "id", value: request.id }],
      update: {
        status: "approved",
        resetCodeHash: await hashCode(code),
        resetCodeExpiresAt: expiresAt,
        resetAttempts: 0
      }
    });
    await update(ctx, user.id, { accountStatus: "recovery_approved" });
    const link = new URL("/sign-in", options.appURL);
    link.searchParams.set("step", "reset-code");
    link.searchParams.set("email", user.email);
    // The fragment never reaches servers or their logs
    link.hash = `code=${code}`;
    await send(
      user.email,
      "Your Account Security Reset code",
      `Your account recovery was approved.\n\nSet up your passkeys: ${link}\n\nOr enter this Account Security Reset code: ${code}\n\nIt expires on ${expiresAt.toDateString()} and works once.`
    );
  }

  async function scheduleDeletion(
    ctx: Ctx2,
    user: StoredUser,
    reason: NonNullable<StoredUser["deletionReason"]>,
    at: Date
  ) {
    await update(ctx, user.id, { deleteAfter: at, deletionReason: reason });
    return at;
  }

  // ── Endpoints ────────────────────────────────────────────────────────────

  const body = (ctx: { body?: unknown }) =>
    (ctx.body ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value : "");

  return {
    id: "account-security",
    schema: {
      user: {
        fields: {
          accountStatus: {
            type: "string",
            required: false,
            input: false,
            defaultValue: "pending"
          },
          deleteAfter: { type: "date", required: false, input: false },
          deletionReason: { type: "string", required: false, input: false },
          backupCodeCreatedAt: { type: "date", required: false, input: false },
          lastSignInAt: { type: "date", required: false, input: false }
        }
      },
      backupCode: {
        fields: {
          userId: {
            type: "string",
            required: true,
            references: { model: "user", field: "id", onDelete: "cascade" }
          },
          codeHash: { type: "string", required: true },
          createdAt: { type: "date", required: true }
        }
      },
      recoveryRequest: {
        fields: {
          userId: {
            type: "string",
            required: true,
            references: { model: "user", field: "id", onDelete: "cascade" }
          },
          status: { type: "string", required: true },
          createdAt: { type: "date", required: true },
          reviewableAt: { type: "date", required: true },
          reviewedAt: { type: "date", required: false },
          reviewedBy: { type: "string", required: false },
          resetCodeHash: { type: "string", required: false },
          resetCodeExpiresAt: { type: "date", required: false },
          resetAttempts: { type: "number", required: false },
          ipAddress: { type: "string", required: false },
          userAgent: { type: "string", required: false }
        }
      }
    },

    endpoints: {
      /** Creates a backup code: at the end of sign-up, or to replace the old one (fresh session). */
      createBackupCode: createAuthEndpoint(
        "/account-security/backup-code",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          const { user, session } = ctx.context.session as unknown as {
            user: StoredUser;
            session: { createdAt: Date };
          };
          if (user.accountStatus === "pending") {
            if ((await countPasskeys(ctx, user.id)) < 2)
              throw fail("BAD_REQUEST", "PASSKEYS_REQUIRED");
          } else if (!isFresh(session)) {
            throw fail("FORBIDDEN", "SESSION_NOT_FRESH");
          }
          const code = newCode();
          const where = [{ field: "userId", value: user.id }];
          await ctx.context.adapter.deleteMany({ model: "backupCode", where });
          const createdAt = new Date();
          await ctx.context.adapter.create({
            model: "backupCode",
            data: { userId: user.id, codeHash: await hashCode(code), createdAt }
          });
          await update(ctx, user.id, { backupCodeCreatedAt: createdAt });
          if (user.accountStatus !== "pending")
            await send(
              user.email,
              "Your backup code was changed",
              "A new backup code was created for your account and the old one no longer works. If this wasn't you, sign in and create a new one, then contact us."
            );
          return ctx.json({ code });
        }
      ),

      /** Ends sign-up once there are two passkeys and a backup code. */
      finishSetup: createAuthEndpoint(
        "/account-security/finish-setup",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          const user = ctx.context.session.user as unknown as StoredUser;
          if (user.accountStatus !== "pending") return ctx.json({ ok: true });
          if ((await countPasskeys(ctx, user.id)) < 2)
            throw fail("BAD_REQUEST", "PASSKEYS_REQUIRED");
          const code = await ctx.context.adapter.findOne({
            model: "backupCode",
            where: [{ field: "userId", value: user.id }]
          });
          if (!code) throw fail("BAD_REQUEST", "BACKUP_CODE_REQUIRED");
          await update(ctx, user.id, {
            accountStatus: "active",
            lastSignInAt: new Date()
          });
          return ctx.json({ ok: true });
        }
      ),

      /** Emails a 6-digit code to start recovery. Same answer whether or not the account exists. */
      sendRecoveryCode: createAuthEndpoint(
        "/account-security/recovery/send-code",
        { method: "POST" },
        async ctx => {
          const email = text(body(ctx).email).trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            throw fail("BAD_REQUEST", "INVALID_EMAIL");
          const user = await findUser(ctx, email);
          if (!user || user.accountStatus === "pending")
            return ctx.json({ ok: true });
          const code = sixDigits();
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(
            recoveryId(email)
          );
          await ctx.context.internalAdapter.createVerificationValue({
            identifier: recoveryId(email),
            value: JSON.stringify({
              hash: await hashCode(code),
              attempts: 0,
              backupAttempts: 0
            }),
            expiresAt: new Date(Date.now() + 15 * 60 * 1000)
          });
          await send(
            user.email,
            `Account recovery code: ${code}`,
            `Your account recovery code is ${code}. It expires in 15 minutes.\n\nIf you didn't ask for it, someone may be trying to get into your account. Signing in with your passkey keeps it safe.`
          );
          return ctx.json({ ok: true });
        }
      ),

      /** Checks the recovery email code without using it up. */
      checkRecoveryCode: createAuthEndpoint(
        "/account-security/recovery/check-code",
        { method: "POST" },
        async ctx => {
          const email = text(body(ctx).email).trim().toLowerCase();
          await checkEmailCode(ctx, email, text(body(ctx).code));
          return ctx.json({ ok: true });
        }
      ),

      /** Email code + backup code: files a recovery request for review. */
      requestRecovery: createAuthEndpoint(
        "/account-security/recovery/request",
        { method: "POST" },
        async ctx => {
          const email = text(body(ctx).email).trim().toLowerCase();
          const { backupAttempts } = await checkEmailCode(
            ctx,
            email,
            text(body(ctx).code)
          );
          if (backupAttempts >= MAX_ATTEMPTS)
            throw fail("FORBIDDEN", "TOO_MANY_ATTEMPTS");
          const user = await findUser(ctx, email);
          if (!user) throw fail("BAD_REQUEST", "INVALID_OTP");
          const stored = await ctx.context.adapter.findOne<{
            id: string;
            codeHash: string;
          }>({
            model: "backupCode",
            where: [{ field: "userId", value: user.id }]
          });
          if (!(await matches(text(body(ctx).backupCode), stored?.codeHash))) {
            await countBackupAttempt(ctx, email);
            throw fail("BAD_REQUEST", "BACKUP_CODE_INVALID");
          }
          // A backup code works once
          await ctx.context.adapter.delete({
            model: "backupCode",
            where: [{ field: "id", value: stored!.id }]
          });
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(
            recoveryId(email)
          );
          const now = new Date();
          const request = await ctx.context.adapter.create<
            Omit<RecoveryRequest, "id">,
            RecoveryRequest
          >({
            model: "recoveryRequest",
            data: {
              userId: user.id,
              status: "awaiting_review",
              createdAt: now,
              reviewableAt: new Date(now.getTime() + reviewDelay),
              ipAddress: ctx.request?.headers.get("x-forwarded-for") ?? null,
              userAgent: ctx.request?.headers.get("user-agent") ?? null
            }
          });
          await update(ctx, user.id, { accountStatus: "recovery_review" });
          await send(
            user.email,
            "We received your account recovery request",
            `A request to reset the passkeys on your account was filed. A team member will review it after ${request.reviewableAt.toDateString()}.\n\nIf this wasn't you, sign in with your passkey now: that cancels the request.`
          );
          await options.notifyReviewers?.({ ...request, email: user.email });
          return ctx.json({ reviewableAt: request.reviewableAt });
        }
      ),

      /** The emailed Account Security Reset code: removes the old passkeys and signs in to set up new ones. */
      redeemResetCode: createAuthEndpoint(
        "/account-security/recovery/redeem",
        { method: "POST" },
        async ctx => {
          const email = text(body(ctx).email).trim().toLowerCase();
          const user = await findUser(ctx, email);
          const request = user
            ? await ctx.context.adapter.findOne<RecoveryRequest>({
                model: "recoveryRequest",
                where: [
                  { field: "userId", value: user.id },
                  { field: "status", value: "approved" }
                ]
              })
            : null;
          if (!user || !request)
            throw fail("BAD_REQUEST", "RESET_CODE_INVALID");
          if (
            (request.resetAttempts ?? 0) >= MAX_ATTEMPTS ||
            !request.resetCodeExpiresAt ||
            new Date(request.resetCodeExpiresAt) < new Date()
          )
            throw fail("BAD_REQUEST", "RESET_CODE_EXPIRED");
          if (!(await matches(text(body(ctx).code), request.resetCodeHash))) {
            await ctx.context.adapter.update({
              model: "recoveryRequest",
              where: [{ field: "id", value: request.id }],
              update: { resetAttempts: (request.resetAttempts ?? 0) + 1 }
            });
            throw fail("BAD_REQUEST", "RESET_CODE_INVALID");
          }
          const where = [{ field: "userId", value: user.id }];
          await ctx.context.adapter.deleteMany({ model: "passkey", where });
          await ctx.context.adapter.deleteMany({ model: "backupCode", where });
          await ctx.context.internalAdapter.deleteUserSessions(user.id);
          await ctx.context.adapter.update({
            model: "recoveryRequest",
            where: [{ field: "id", value: request.id }],
            update: { status: "redeemed", resetCodeHash: null }
          });
          const updated = await update(ctx, user.id, {
            accountStatus: "pending",
            deleteAfter: null,
            deletionReason: null
          });
          const session = await ctx.context.internalAdapter.createSession(
            user.id
          );
          await setSessionCookie(ctx, { session, user: updated });
          return ctx.json({ ok: true });
        }
      ),

      /** After a failed recovery: delete now, cancel the subscription, or wait for deletion. */
      giveUpRecovery: createAuthEndpoint(
        "/account-security/recovery/give-up",
        { method: "POST" },
        async ctx => {
          const email = text(body(ctx).email).trim().toLowerCase();
          const choice = text(body(ctx).choice);
          await checkEmailCode(ctx, email, text(body(ctx).code));
          const user = await findUser(ctx, email);
          if (!user) throw fail("BAD_REQUEST", "INVALID_OTP");
          if (choice === "delete") {
            await deleteEverything(ctx, user);
            await ctx.context.internalAdapter.deleteVerificationByIdentifier(
              recoveryId(email)
            );
            await send(
              user.email,
              "Your account was deleted",
              "Your account and its data were deleted, and your subscription was ended."
            );
            return ctx.json({ deleted: true, deleteAfter: null });
          }
          if (choice === "cancel-subscription")
            await options.cancelSubscription?.(user, { at: "now" });
          const deleteAfter =
            user.deleteAfter && user.deletionReason === "recovery_failed"
              ? new Date(user.deleteAfter)
              : await scheduleDeletion(
                  ctx,
                  user,
                  "recovery_failed",
                  new Date(Date.now() + grace)
                );
          return ctx.json({ deleted: false, deleteAfter });
        }
      ),

      /** The user picks a date to delete their account. Needs a fresh session. */
      scheduleDeletion: createAuthEndpoint(
        "/account-security/deletion/schedule",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          const { user, session } = ctx.context.session as unknown as {
            user: StoredUser;
            session: { createdAt: Date };
          };
          if (!isFresh(session)) throw fail("FORBIDDEN", "SESSION_NOT_FRESH");
          const at = new Date(text(body(ctx).date));
          if (
            Number.isNaN(at.getTime()) ||
            at.getTime() < Date.now() ||
            at.getTime() > Date.now() + maxScheduled
          )
            throw fail("BAD_REQUEST", "INVALID_DELETION_DATE");
          await options.cancelSubscription?.(user, { at });
          await scheduleDeletion(ctx, user, "user_requested", at);
          return ctx.json({ deleteAfter: at });
        }
      ),

      cancelDeletion: createAuthEndpoint(
        "/account-security/deletion/cancel",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          const user = ctx.context.session.user as unknown as StoredUser;
          await update(ctx, user.id, {
            deleteAfter: null,
            deletionReason: null
          });
          return ctx.json({ ok: true });
        }
      ),

      /** Reviewers: open requests, oldest first. */
      listRecoveryRequests: createAuthEndpoint(
        "/account-security/admin/requests",
        { method: "GET", use: [sessionMiddleware] },
        async ctx => {
          if (!isReviewer(ctx.context.session.user as unknown as StoredUser))
            throw fail("FORBIDDEN", "FORBIDDEN");
          const requests = await ctx.context.adapter.findMany<RecoveryRequest>({
            model: "recoveryRequest",
            where: [
              {
                field: "status",
                operator: "in",
                value: ["awaiting_review", "approved"]
              }
            ],
            sortBy: { field: "createdAt", direction: "asc" }
          });
          const withEmails = await Promise.all(
            requests.map(async request => {
              const user = await ctx.context.internalAdapter.findUserById(
                request.userId
              );
              const { resetCodeHash: _hidden, ...rest } = request;
              return { ...rest, email: user?.email ?? "" };
            })
          );
          return ctx.json({ requests: withEmails });
        }
      ),

      /** Reviewers: approve after the wait, which emails the reset code. */
      approveRecovery: createAuthEndpoint(
        "/account-security/admin/approve",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          const reviewer = ctx.context.session.user as unknown as StoredUser;
          if (!isReviewer(reviewer)) throw fail("FORBIDDEN", "FORBIDDEN");
          const request = await ctx.context.adapter.findOne<RecoveryRequest>({
            model: "recoveryRequest",
            where: [{ field: "id", value: text(body(ctx).requestId) }]
          });
          if (!request || request.status !== "awaiting_review")
            throw fail("BAD_REQUEST", "REQUEST_NOT_FOUND");
          if (new Date(request.reviewableAt) > new Date())
            throw fail("BAD_REQUEST", "REVIEW_TOO_EARLY");
          const user = (await ctx.context.internalAdapter.findUserById(
            request.userId
          )) as StoredUser | null;
          if (!user) throw fail("BAD_REQUEST", "REQUEST_NOT_FOUND");
          await ctx.context.adapter.update({
            model: "recoveryRequest",
            where: [{ field: "id", value: request.id }],
            update: { reviewedAt: new Date(), reviewedBy: reviewer.id }
          });
          await emailResetCode(ctx, user, request);
          return ctx.json({ ok: true });
        }
      ),

      /** Reviewers: deny, which schedules deletion after the grace period. */
      denyRecovery: createAuthEndpoint(
        "/account-security/admin/deny",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          const reviewer = ctx.context.session.user as unknown as StoredUser;
          if (!isReviewer(reviewer)) throw fail("FORBIDDEN", "FORBIDDEN");
          const request = await ctx.context.adapter.findOne<RecoveryRequest>({
            model: "recoveryRequest",
            where: [{ field: "id", value: text(body(ctx).requestId) }]
          });
          if (!request || request.status !== "awaiting_review")
            throw fail("BAD_REQUEST", "REQUEST_NOT_FOUND");
          const user = (await ctx.context.internalAdapter.findUserById(
            request.userId
          )) as StoredUser | null;
          await ctx.context.adapter.update({
            model: "recoveryRequest",
            where: [{ field: "id", value: request.id }],
            update: {
              status: "denied",
              reviewedAt: new Date(),
              reviewedBy: reviewer.id
            }
          });
          if (user) {
            await update(ctx, user.id, { accountStatus: "active" });
            const at = await scheduleDeletion(
              ctx,
              user,
              "recovery_failed",
              new Date(Date.now() + grace)
            );
            await send(
              user.email,
              "We couldn't recover your account",
              `We weren't able to confirm this account is yours. It will be deleted on ${at.toDateString()}. If you find your passkey before then, sign in to keep it.`
            );
          }
          return ctx.json({ ok: true });
        }
      ),

      /**
       * Reviewers: for an older account with no passkey, or a support case confirmed
       * another way. Removes its passkeys and emails a reset code straight away.
       */
      resetUser: createAuthEndpoint(
        "/account-security/admin/reset-user",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          const reviewer = ctx.context.session.user as unknown as StoredUser;
          if (!isReviewer(reviewer)) throw fail("FORBIDDEN", "FORBIDDEN");
          const email = text(body(ctx).email).trim().toLowerCase();
          const user = await findUser(ctx, email);
          if (!user) throw fail("BAD_REQUEST", "USER_NOT_FOUND");
          const where = [{ field: "userId", value: user.id }];
          await ctx.context.adapter.deleteMany({ model: "passkey", where });
          await ctx.context.internalAdapter.deleteUserSessions(user.id);
          const now = new Date();
          const request = await ctx.context.adapter.create<
            Omit<RecoveryRequest, "id">,
            RecoveryRequest
          >({
            model: "recoveryRequest",
            data: {
              userId: user.id,
              status: "awaiting_review",
              createdAt: now,
              reviewableAt: now,
              reviewedAt: now,
              reviewedBy: reviewer.id
            }
          });
          await emailResetCode(ctx, user, request);
          return ctx.json({ ok: true });
        }
      )
    },

    hooks: {
      before: [
        {
          // Passcode sign-in only creates new accounts or resumes a sign-up with no passkey yet
          matcher: ctx => ctx.path === "/sign-in/email-otp",
          handler: createAuthMiddleware(async ctx => {
            const user = await findUser(ctx, text(body(ctx).email));
            if (!user) return;
            const resumable =
              user.accountStatus === "pending" &&
              (await countPasskeys(ctx, user.id)) === 0;
            // Same error as a wrong code, so nobody learns the account exists
            if (!resumable) throw fail("BAD_REQUEST", "INVALID_OTP");
          })
        },
        {
          // Every account keeps at least two passkeys
          matcher: ctx => ctx.path === "/passkey/delete-passkey",
          handler: createAuthMiddleware(async ctx => {
            const session = await getSessionFromCtx(ctx);
            if (!session) return;
            if ((await countPasskeys(ctx, session.user.id)) <= 2)
              throw fail("BAD_REQUEST", "PASSKEY_MINIMUM");
          })
        },
        {
          // A sign-up that isn't finished can only finish setting up
          matcher: ctx =>
            !SETUP_PATHS.some(path =>
              path.endsWith("*")
                ? ctx.path?.startsWith(path.slice(0, -1))
                : ctx.path === path
            ),
          handler: createAuthMiddleware(async ctx => {
            const session = await getSessionFromCtx(ctx);
            const status = (session?.user as StoredUser | undefined)
              ?.accountStatus;
            if (status === "pending")
              throw fail("FORBIDDEN", "ACCOUNT_SETUP_INCOMPLETE");
          })
        }
      ],
      after: [
        {
          // Any passkey sign-in proves the owner is back: cancel recovery and pending deletion
          matcher: ctx => ctx.path === "/passkey/verify-authentication",
          handler: createAuthMiddleware(async ctx => {
            const user = ctx.context.newSession?.user as StoredUser | undefined;
            if (!user) return;
            const changes: Partial<StoredUser> = { lastSignInAt: new Date() };
            let cancelled = false;
            if (
              user.accountStatus === "recovery_review" ||
              user.accountStatus === "recovery_approved"
            ) {
              changes.accountStatus = "active";
              cancelled = true;
              const open = await ctx.context.adapter.findMany<RecoveryRequest>({
                model: "recoveryRequest",
                where: [
                  { field: "userId", value: user.id },
                  {
                    field: "status",
                    operator: "in",
                    value: ["awaiting_review", "approved"]
                  }
                ]
              });
              for (const request of open)
                await ctx.context.adapter.update({
                  model: "recoveryRequest",
                  where: [{ field: "id", value: request.id }],
                  update: { status: "cancelled", resetCodeHash: null }
                });
            }
            if (
              user.deletionReason === "recovery_failed" ||
              user.deletionReason === "inactive"
            ) {
              changes.deleteAfter = null;
              changes.deletionReason = null;
              cancelled = true;
            }
            await update(ctx, user.id, changes);
            if (cancelled)
              await send(
                user.email,
                "You signed in, so we stopped your account recovery",
                "You signed in with a passkey, so any recovery request and planned deletion for your account were cancelled."
              );
          })
        }
      ]
    },

    init() {
      return {
        options: {
          databaseHooks: {
            session: {
              create: {
                // Social providers create accounts, but never sign in to existing ones:
                // every account signs in with its passkey.
                before: async (session, ctx) => {
                  if (!ctx?.path?.startsWith("/callback")) return;
                  const user = (await ctx.context.internalAdapter.findUserById(
                    session.userId
                  )) as StoredUser | null;
                  if (user && user.accountStatus !== "pending")
                    throw fail("FORBIDDEN", "USE_PASSKEY_TO_SIGN_IN");
                }
              }
            }
          }
        }
      };
    },

    $ERROR_CODES: {}
  } satisfies BetterAuthPlugin;
}

/** What a pending (unfinished) account may call. */
const SETUP_PATHS = [
  "/get-session",
  "/sign-out",
  "/ok",
  "/error",
  "/sign-in/*",
  "/callback/*",
  "/email-otp/send-verification-otp",
  "/passkey/generate-register-options",
  "/passkey/verify-registration",
  "/passkey/generate-authenticate-options",
  "/passkey/verify-authentication",
  "/passkey/list-user-passkeys",
  "/passkey/update-passkey",
  "/account-security/backup-code",
  "/account-security/finish-setup",
  "/account-security/recovery/*"
];

/**
 * Background work. Run every 15 minutes or so (a cron job, a Cloudflare Cron Trigger,
 * or setInterval for a single server). Safe to run more often or to overlap.
 */
export async function runAccountMaintenance(
  auth: { $context: Promise<unknown> },
  options: AccountSecurityOptions
) {
  const ctx = (await auth.$context) as Ctx2Context;
  const now = Date.now();
  const send = (to: string, subject: string, text: string) =>
    Promise.resolve(options.sendEmail({ to, subject, text })).catch(() => {});
  const users = await ctx.adapter.findMany<StoredUser>({ model: "user" });

  for (const user of users) {
    // 1. Sign-ups that were never finished
    const pendingFor = (options.pendingSignupMinutes ?? 60) * 60 * 1000;
    if (
      user.accountStatus === "pending" &&
      now - new Date(user.createdAt).getTime() > pendingFor &&
      !user.backupCodeCreatedAt
    ) {
      await removeUser(ctx, user);
      continue;
    }

    // 2. Inactive for too long (never for paying subscribers)
    const inactivity = options.inactivity ?? {
      deleteAfterDays: 730,
      warningDays: 30
    };
    if (inactivity && user.accountStatus === "active" && !user.deleteAfter) {
      const last = new Date(user.lastSignInAt ?? user.createdAt).getTime();
      const paying = (await options.hasActiveSubscription?.(user)) ?? false;
      if (!paying && now - last > inactivity.deleteAfterDays * DAY) {
        const at = new Date(now + inactivity.warningDays * DAY);
        await ctx.internalAdapter.updateUser(user.id, {
          deleteAfter: at,
          deletionReason: "inactive"
        } as never);
        await send(
          user.email,
          "Your account will be deleted soon",
          `We haven't seen you in a long time. Sign in before ${at.toDateString()} to keep your account.`
        );
      }
    }

    // 3. Deletion day has come
    if (user.deleteAfter && new Date(user.deleteAfter).getTime() <= now) {
      await options.cancelSubscription?.(user, { at: "now" });
      await removeUser(ctx, user);
      await send(
        user.email,
        "Your account was deleted",
        "Your account and its data were deleted."
      );
    }
  }

  // 4. Reset codes that were never used
  const approved = await ctx.adapter.findMany<RecoveryRequest>({
    model: "recoveryRequest",
    where: [{ field: "status", value: "approved" }]
  });
  for (const request of approved) {
    if (
      request.resetCodeExpiresAt &&
      new Date(request.resetCodeExpiresAt).getTime() < now
    ) {
      await ctx.adapter.update({
        model: "recoveryRequest",
        where: [{ field: "id", value: request.id }],
        update: { status: "expired", resetCodeHash: null }
      });
      const grace = (options.deletionGraceDays ?? 60) * DAY;
      await ctx.internalAdapter.updateUser(request.userId, {
        accountStatus: "active",
        deleteAfter: new Date(now + grace),
        deletionReason: "recovery_failed"
      } as never);
    }
  }
}

type Ctx2Context = {
  adapter: {
    findMany: <T>(query: {
      model: string;
      where?: { field: string; value: unknown }[];
    }) => Promise<T[]>;
    deleteMany: (query: {
      model: string;
      where: { field: string; value: unknown }[];
    }) => Promise<unknown>;
    update: (query: {
      model: string;
      where: { field: string; value: unknown }[];
      update: Record<string, unknown>;
    }) => Promise<unknown>;
  };
  internalAdapter: {
    updateUser: (id: string, data: never) => Promise<unknown>;
    deleteUser: (id: string) => Promise<void>;
    deleteUserSessions: (id: string) => Promise<void>;
  };
};

async function removeUser(ctx: Ctx2Context, user: StoredUser) {
  const where = [{ field: "userId", value: user.id }];
  for (const model of ["passkey", "backupCode", "recoveryRequest"])
    await ctx.adapter.deleteMany({ model, where });
  await ctx.internalAdapter.deleteUserSessions(user.id);
  await ctx.internalAdapter.deleteUser(user.id);
}
