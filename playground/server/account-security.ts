/**
 * A reference Better Auth plugin for the passkey-only flow that the extension's
 * screens expect. The playground runs it so the flow can be tried and tested;
 * your own server (for example Hono Startup) should carry its own copy.
 *
 * It leans on Better Auth's own features wherever they exist:
 * - sign-up and reset codes are the emailOTP plugin's codes
 * - reviewers list locked accounts with the admin plugin's listUsers, and delete
 *   accounts with its removeUser
 * - subscriptions are cancelled in a databaseHooks.user.delete hook, so every way
 *   of deleting an account (by the user, a reviewer or the clean-up job) does it
 *
 * What it adds:
 * - account states on the user: pending (sign-up not finished), active, and locked
 *   (a reviewer removed the passkeys; the user may set up new ones once approved)
 * - two reviewer endpoints: lock an account (remove its passkeys now) and send a reset
 *   code, each with a mandatory wait
 * - hooks: emailed codes only sign in new or approved accounts, every account keeps
 *   two passkeys, unfinished accounts can only finish setting up, and social providers
 *   never sign in to existing accounts
 * - deletion on a date the user picks, and after a long time without signing in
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

export interface AccountSecurityOptions {
  /** Sends one email. */
  sendEmail: (message: {
    to: string;
    subject: string;
    text: string;
  }) => Promise<void> | void;
  /**
   * Emails the user a sign-in code once a reviewer approves the reset. Usually
   * `email => auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } })`,
   * with `sendVerificationOTP` wording the email as a reset code for locked accounts.
   */
  sendResetCode: (email: string) => Promise<unknown>;
  /** Ends the user's subscription, now or at the given date. Called before any deletion. */
  cancelSubscription?: (
    user: StoredUser,
    when: { at: "now" | Date }
  ) => Promise<void> | void;
  /** Accounts with an active subscription are never deleted for inactivity. */
  hasActiveSubscription?: (user: StoredUser) => Promise<boolean> | boolean;
  /** Who may lock accounts and send reset codes. Default: users with the admin role. */
  isReviewer?: (user: StoredUser) => boolean;
  /** Shortest wait between locking an account and sending a reset code. Default: 7 days. */
  waitBeforeResetDays?: number;
  /** Shortest wait between locking an account and deleting it. Default: 60 days. */
  waitBeforeDeleteDays?: number;
  /** How long after approval the user can sign in with an emailed code. Default: 7 days. */
  resetWindowDays?: number;
  /** Delete accounts not signed in to for this long. Default: 2 years. false turns it off. */
  inactivity?: { deleteAfterDays: number; warningDays: number } | false;
  /** How far ahead users may schedule their own deletion. Default: 365 days. */
  maxScheduledDeletionDays?: number;
  /** Unfinished sign-ups are deleted after this long. Default: 60 minutes. */
  pendingSignupMinutes?: number;
  /** A session counts as fresh this long after a passkey check. Default: 10 minutes. */
  freshMinutes?: number;
}

export type AccountStatus = "pending" | "active" | "locked";

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role?: string | null;
  createdAt: Date;
  accountStatus?: AccountStatus | null;
  lockedAt?: Date | null;
  resetAllowedAt?: Date | null;
  deleteAllowedAt?: Date | null;
  resetApprovedUntil?: Date | null;
  deleteAfter?: Date | null;
  deletionReason?: "inactive" | "user_requested" | null;
  lastSignInAt?: Date | null;
}

const DAY = 24 * 60 * 60 * 1000;

/** Error codes the extension has messages for. */
const fail = (status: "BAD_REQUEST" | "FORBIDDEN", code: string) =>
  new APIError(status, { code, message: code });

const isPast = (date: Date | string | null | undefined) =>
  !!date && new Date(date).getTime() <= Date.now();

export function accountSecurity(options: AccountSecurityOptions) {
  const waitBeforeReset = (options.waitBeforeResetDays ?? 7) * DAY;
  const waitBeforeDelete = (options.waitBeforeDeleteDays ?? 60) * DAY;
  const resetWindow = (options.resetWindowDays ?? 7) * DAY;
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

  type Ctx = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];
  type Ctx2 = { context: Ctx["context"] };

  const countPasskeys = (ctx: Ctx2, userId: string) =>
    ctx.context.adapter.count({
      model: "passkey",
      where: [{ field: "userId", value: userId }]
    });

  async function findUser(ctx: Ctx2, email: string) {
    const found = await ctx.context.internalAdapter.findUserByEmail(
      email.trim().toLowerCase()
    );
    return (found?.user as StoredUser | undefined) ?? null;
  }

  const update = (ctx: Ctx2, userId: string, data: Partial<StoredUser>) =>
    ctx.context.internalAdapter.updateUser(userId, data as never);

  /** Can sign in with an emailed code: a reviewer approved a reset that hasn't run out. */
  const resetApproved = (user: StoredUser) =>
    user.accountStatus === "locked" &&
    !!user.resetApprovedUntil &&
    !isPast(user.resetApprovedUntil);

  function requireReviewer(ctx: { context: { session: unknown } }) {
    const session = ctx.context.session as { user: StoredUser } | null;
    if (!session || !isReviewer(session.user))
      throw fail("FORBIDDEN", "FORBIDDEN");
  }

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
          lockedAt: { type: "date", required: false, input: false },
          resetAllowedAt: { type: "date", required: false, input: false },
          deleteAllowedAt: { type: "date", required: false, input: false },
          resetApprovedUntil: { type: "date", required: false, input: false },
          deleteAfter: { type: "date", required: false, input: false },
          deletionReason: { type: "string", required: false, input: false },
          lastSignInAt: { type: "date", required: false, input: false }
        }
      }
    },

    endpoints: {
      /**
       * Reviewers: removes every passkey and signs the account out everywhere, right
       * away (e.g. a stolen security key). Starts the waits before a reset or deletion.
       */
      lockAccount: createAuthEndpoint(
        "/account-security/admin/lock",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          requireReviewer(ctx);
          const user = await findUser(ctx, text(body(ctx).email));
          if (!user) throw fail("BAD_REQUEST", "USER_NOT_FOUND");
          await ctx.context.adapter.deleteMany({
            model: "passkey",
            where: [{ field: "userId", value: user.id }]
          });
          await ctx.context.internalAdapter.deleteUserSessions(user.id);
          // Locking again removes any new passkeys but never restarts the waits
          if (user.accountStatus === "locked") return ctx.json(user);
          const now = Date.now();
          const locked = await update(ctx, user.id, {
            accountStatus: "locked",
            lockedAt: new Date(now),
            resetAllowedAt: new Date(now + waitBeforeReset),
            deleteAllowedAt: new Date(now + waitBeforeDelete),
            resetApprovedUntil: null
          });
          await send(
            user.email,
            "We removed the passkeys from your account",
            "At your request, our support team removed every passkey from your account and signed it out everywhere. Nobody can sign in to it now.\n\nWe'll email you once we've finished reviewing your request. If you didn't ask for this, reply to this email."
          );
          return ctx.json(locked);
        }
      ),

      /**
       * Reviewers: after the wait, lets a locked account sign in with an emailed code
       * for a few days, and sends the first code. The user then sets up new passkeys.
       */
      sendResetCode: createAuthEndpoint(
        "/account-security/admin/send-reset-code",
        { method: "POST", use: [sessionMiddleware] },
        async ctx => {
          requireReviewer(ctx);
          const user = await findUser(ctx, text(body(ctx).email));
          if (!user) throw fail("BAD_REQUEST", "USER_NOT_FOUND");
          if (user.accountStatus !== "locked")
            throw fail("BAD_REQUEST", "ACCOUNT_NOT_LOCKED");
          if (!isPast(user.resetAllowedAt))
            throw fail("BAD_REQUEST", "REVIEW_TOO_EARLY");
          const approved = await update(ctx, user.id, {
            resetApprovedUntil: new Date(Date.now() + resetWindow)
          });
          await options.sendResetCode(user.email);
          return ctx.json(approved);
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
          if (Date.now() - new Date(session.createdAt).getTime() > freshFor)
            throw fail("FORBIDDEN", "SESSION_NOT_FRESH");
          const at = new Date(text(body(ctx).date));
          if (
            Number.isNaN(at.getTime()) ||
            at.getTime() < Date.now() ||
            at.getTime() > Date.now() + maxScheduled
          )
            throw fail("BAD_REQUEST", "INVALID_DELETION_DATE");
          await options.cancelSubscription?.(user, { at });
          await update(ctx, user.id, {
            deleteAfter: at,
            deletionReason: "user_requested"
          });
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
      )
    },

    hooks: {
      before: [
        {
          // Emailed codes sign in only new accounts, unfinished sign-ups, and approved resets
          matcher: ctx => ctx.path === "/sign-in/email-otp",
          handler: createAuthMiddleware(async ctx => {
            const user = await findUser(ctx, text(body(ctx).email));
            if (!user || resetApproved(user)) return;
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
          // Reviewers can delete a locked account only after its wait
          matcher: ctx => ctx.path === "/admin/remove-user",
          handler: createAuthMiddleware(async ctx => {
            const user = (await ctx.context.internalAdapter.findUserById(
              text(body(ctx).userId)
            )) as StoredUser | null;
            if (
              user?.accountStatus === "locked" &&
              !isPast(user.deleteAllowedAt)
            )
              throw fail("BAD_REQUEST", "REVIEW_TOO_EARLY");
          })
        },
        {
          // An unfinished account (new, or after a reset) can only finish setting up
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
            if (status === "pending" || status === "locked")
              throw fail("FORBIDDEN", "ACCOUNT_SETUP_INCOMPLETE");
          })
        }
      ],
      after: [
        {
          // The second passkey finishes setup
          matcher: ctx => ctx.path === "/passkey/verify-registration",
          handler: createAuthMiddleware(async ctx => {
            const session = await getSessionFromCtx(ctx);
            const user = session?.user as StoredUser | undefined;
            if (!user || user.accountStatus === "active") return;
            if ((await countPasskeys(ctx, user.id)) < 2) return;
            await update(ctx, user.id, {
              accountStatus: "active",
              lockedAt: null,
              resetAllowedAt: null,
              deleteAllowedAt: null,
              resetApprovedUntil: null,
              lastSignInAt: new Date()
            });
          })
        },
        {
          // A passkey sign-in counts as activity: it stops a deletion for inactivity
          matcher: ctx => ctx.path === "/passkey/verify-authentication",
          handler: createAuthMiddleware(async ctx => {
            const user = ctx.context.newSession?.user as StoredUser | undefined;
            if (!user) return;
            const changes: Partial<StoredUser> = { lastSignInAt: new Date() };
            if (user.deletionReason === "inactive") {
              changes.deleteAfter = null;
              changes.deletionReason = null;
            }
            await update(ctx, user.id, changes);
          })
        }
      ]
    },

    init(context) {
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
            },
            user: {
              delete: {
                // Every deletion ends the subscription: by the user, a reviewer or the clean-up job
                before: async user => {
                  await options.cancelSubscription?.(user as StoredUser, {
                    at: "now"
                  });
                  // Databases with foreign keys cascade this; the memory adapter doesn't
                  await context.adapter.deleteMany({
                    model: "passkey",
                    where: [{ field: "userId", value: user.id }]
                  });
                },
                after: async user => {
                  if ((user as StoredUser).accountStatus === "pending") return;
                  await send(
                    user.email,
                    "Your account was deleted",
                    "Your account and its data were deleted, and your subscription was ended."
                  );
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

/** What an unfinished account may call. */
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
  "/passkey/update-passkey"
];

/**
 * Background work. Run every 15 minutes or so (a cron job, a Cloudflare Cron Trigger,
 * or setInterval for a single server). Safe to run more often or to overlap.
 */
export async function runAccountMaintenance(
  auth: { $context: Promise<unknown> },
  options: AccountSecurityOptions
) {
  const ctx = (await auth.$context) as MaintenanceContext;
  const now = Date.now();
  const users = await ctx.adapter.findMany<StoredUser>({ model: "user" });
  const inactivity = options.inactivity ?? {
    deleteAfterDays: 730,
    warningDays: 30
  };

  for (const user of users) {
    // 1. Sign-ups that were never finished
    const pendingFor = (options.pendingSignupMinutes ?? 60) * 60 * 1000;
    if (
      user.accountStatus === "pending" &&
      now - new Date(user.createdAt).getTime() > pendingFor
    ) {
      await ctx.internalAdapter.deleteUser(user.id);
      continue;
    }

    // 2. Inactive for too long (never for paying subscribers)
    if (inactivity && user.accountStatus === "active" && !user.deleteAfter) {
      const last = new Date(user.lastSignInAt ?? user.createdAt).getTime();
      const paying = (await options.hasActiveSubscription?.(user)) ?? false;
      if (!paying && now - last > inactivity.deleteAfterDays * DAY) {
        const at = new Date(now + inactivity.warningDays * DAY);
        await ctx.internalAdapter.updateUser(user.id, {
          deleteAfter: at,
          deletionReason: "inactive"
        } as never);
        await Promise.resolve(
          options.sendEmail({
            to: user.email,
            subject: "Your account will be deleted soon",
            text: `We haven't seen you in a long time. Sign in before ${at.toDateString()} to keep your account.`
          })
        ).catch(() => {});
      }
    }

    // 3. Deletion day has come (the delete hook ends the subscription and emails the user)
    if (user.deleteAfter && new Date(user.deleteAfter).getTime() <= now)
      await ctx.internalAdapter.deleteUser(user.id);
  }
}

type MaintenanceContext = {
  adapter: {
    findMany: <T>(query: { model: string }) => Promise<T[]>;
  };
  internalAdapter: {
    updateUser: (id: string, data: never) => Promise<unknown>;
    deleteUser: (id: string) => Promise<void>;
  };
};
