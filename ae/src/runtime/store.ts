import { defineStore } from "pinia";
import {
  computed,
  inject,
  markRaw,
  onScopeDispose,
  shallowRef,
  type InjectionKey
} from "vue";

import { createClient, type BetterAuthClient } from "./client";
import { defaultMessages } from "./messages";
import { toAuthError, type AuthError, type AuthResult } from "./errors";
import type { AuthUser, ResolvedOptions } from "./options";

/** What the boot file hands to the store. One per app, so one per request in SSR. */
export interface BetterAuthContext {
  options: ResolvedOptions;
  /** Headers of the incoming request, only during SSR. */
  requestHeaders?: Record<string, string>;
}

export const betterAuthContextKey: InjectionKey<BetterAuthContext> =
  Symbol("better-auth-quasar");

export interface AuthSession {
  id: string;
  userId: string;
  expiresAt: Date;
  [field: string]: unknown;
}

export interface Passkey {
  id: string;
  name?: string | null | undefined;
  createdAt: Date;
  deviceType?: string;
}

/** A recovery request as reviewers see it. */
export interface RecoveryRequestSummary {
  id: string;
  email: string;
  status: "awaiting_review" | "approved";
  createdAt: string;
  reviewableAt: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export const useBetterAuthStore = defineStore("better-auth", () => {
  const context = inject(betterAuthContextKey, null);
  if (!context) {
    throw new Error(
      "[better-auth-quasar] The store was used before the extension was set up. " +
        "Create src/boot/better-auth.ts (or .js) with defineBetterAuth() and add it to the boot list in quasar.config."
    );
  }

  const { options } = context;
  const isBrowser = typeof window !== "undefined";
  const client = createClient(options, context.requestHeaders);

  // ── State ────────────────────────────────────────────────────────────────

  const user = shallowRef<AuthUser | null>(null);
  const session = shallowRef<AuthSession | null>(null);
  /** True until the first session check has finished. */
  const isLoading = shallowRef(true);

  const isAuthenticated = computed(() => user.value !== null);

  function setSession(
    data: { user: unknown; session: unknown } | null | undefined
  ) {
    user.value = (data?.user as AuthUser | undefined) ?? null;
    session.value = (data?.session as AuthSession | undefined) ?? null;
  }

  // ── Session ──────────────────────────────────────────────────────────────

  let firstCheck: Promise<void> | null = null;

  /** Fetches the current session from the server. */
  async function refresh(): Promise<void> {
    try {
      // The empty arguments keep this valid in apps that type-check without `strict`
      const { data } = await client.getSession({ query: {} });
      setSession(data);
    } catch {
      // Network trouble: keep what we have rather than signing the user out
    } finally {
      isLoading.value = false;
    }
  }

  /** Resolves once we know whether the user is signed in. Safe to call many times. */
  function ready(): Promise<void> {
    if (!isLoading.value) return Promise.resolve();
    firstCheck ??= refresh();
    return firstCheck;
  }

  if (isBrowser) {
    // Better Auth keeps this up to date: after sign-in and sign-out, when the
    // window regains focus, and when another tab signs in or out.
    const unsubscribe = client.useSession.subscribe(state => {
      // Skip in-between states: during a refetch the atom still holds the previous session
      if (state.isPending || state.isRefetching) return;
      setSession(state.data);
      isLoading.value = false;
    });
    onScopeDispose(unsubscribe);
  }

  /** Lets the browser reuse the session that SSR already loaded instead of fetching again. */
  function hydrate() {
    if (user.value && session.value) {
      client.hydrateSession({
        user: user.value,
        session: session.value
      } as never);
      isLoading.value = false;
    }
  }

  // ── JWT ──────────────────────────────────────────────────────────────────

  let cachedToken: { value: string; expiresAt: number } | null = null;
  let tokenRequest: Promise<string | null> | null = null;

  /**
   * Returns a JWT for the signed-in user, to call your own APIs with
   * `Authorization: Bearer <token>`. Reuses the token until shortly before it expires.
   * Returns null when signed out. Requires the `jwt` option and Better Auth's `jwt()` server plugin.
   */
  async function getToken(): Promise<string | null> {
    if (!options.jwt) {
      throw new Error(
        "[better-auth-quasar] getToken() needs `jwt: true` in defineBetterAuth()."
      );
    }
    await ready();
    if (!session.value) return null;
    if (cachedToken && cachedToken.expiresAt - Date.now() > 30_000)
      return cachedToken.value;

    // Several callers at once share one request
    tokenRequest ??= (async () => {
      try {
        // Typed by hand: without `strict`, TypeScript can't work out $fetch's return type
        const { data } = (await client.$fetch<{ token: string }>("/token", {
          method: "GET"
        })) as { data: { token: string } | null };
        if (!data?.token) return null;
        cachedToken = { value: data.token, expiresAt: readExpiry(data.token) };
        return data.token;
      } catch {
        return null;
      } finally {
        tokenRequest = null;
      }
    })();
    return tokenRequest;
  }

  // ── Roles ────────────────────────────────────────────────────────────────

  /** True when the signed-in user has at least one of the given roles. */
  function hasRole(role: string | string[]): boolean {
    if (!user.value) return false;
    const wanted = Array.isArray(role) ? role : [role];
    const roles = options.getRoles(user.value);
    return wanted.some(r => roles.includes(r));
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  type ClientResponse<T> = { data: T | null; error: unknown };

  /** Runs a Better Auth call and always returns a friendly result, never throws. */
  async function run<T>(
    call: () => Promise<ClientResponse<T>>
  ): Promise<AuthResult<T>> {
    try {
      const { data, error } = await call();
      if (error) return fail(error);
      return { data: data as T, error: null };
    } catch (exception) {
      return fail(exception);
    }
  }

  function fail(raw: unknown): { data: null; error: AuthError } {
    return { data: null, error: toAuthError(raw, options) };
  }

  function failWith(code: string): { data: null; error: AuthError } {
    return fail({ code });
  }

  /** Trims and lowercases, and catches obvious typos before a round trip. */
  function cleanEmail(email: string): string | null {
    const cleaned = email.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : null;
  }

  /**
   * Checks an email before any request: trims and lowercases it,
   * or returns INVALID_EMAIL with a message for the user.
   */
  function checkEmail(email: string): AuthResult<string> {
    const cleaned = cleanEmail(email);
    return cleaned ? { data: cleaned, error: null } : failWith("INVALID_EMAIL");
  }

  /** Builds a full URL in this app, for links that come back from an email. */
  function appUrl(path: string): string {
    return isBrowser ? new URL(path, window.location.origin).toString() : path;
  }

  // ── Text ─────────────────────────────────────────────────────────────────

  /** Returns user-facing text by key, with the app's overrides and {placeholders} filled in. */
  function text(
    key: string,
    values: Record<string, string | number> = {}
  ): string {
    const template = options.messages[key] ?? defaultMessages[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      String(values[name] ?? match)
    );
  }

  /** Calls one of the account-security plugin's endpoints on your server. */
  function security<T>(
    path: string,
    body?: Record<string, unknown>
  ): Promise<AuthResult<T>> {
    return run(
      () =>
        client.$fetch<T>(`/account-security/${path}`, {
          method: body === undefined ? "GET" : "POST",
          ...(body === undefined ? {} : { body })
        }) as Promise<ClientResponse<T>>
    );
  }

  function ok(result: AuthResult<unknown>): AuthResult {
    return result.error
      ? { data: null, error: result.error }
      : { data: undefined, error: null };
  }

  // ── Account state ────────────────────────────────────────────────────────

  /**
   * True once sign-up is finished: two passkeys and a backup code.
   * Signed-in users who haven't finished only see the setup screens.
   */
  const isSetupComplete = computed(
    () => !!user.value && user.value.accountStatus !== "pending"
  );

  // ── Sign up ──────────────────────────────────────────────────────────────

  /**
   * Emails a code to confirm a new account's address. If the address already has an
   * account, the server emails a note instead, so the screen never reveals it.
   */
  async function startSignUp(email: string): Promise<AuthResult> {
    const cleaned = cleanEmail(email);
    if (!cleaned) return failWith("INVALID_EMAIL");
    return ok(
      await run(() =>
        client.emailOtp.sendVerificationOtp({ email: cleaned, type: "sign-in" })
      )
    );
  }

  /** Confirms the address with the emailed code. The new account then sets up its passkeys. */
  async function verifySignUpCode(
    email: string,
    code: string
  ): Promise<AuthResult> {
    const cleaned = cleanEmail(email);
    if (!cleaned) return failWith("INVALID_EMAIL");
    const otp = code.replace(/\s+/g, "");
    if (!otp) return failWith("INVALID_OTP");
    const result = await run(() =>
      client.signIn.emailOtp({ email: cleaned, otp })
    );
    if (result.error) return { data: null, error: result.error };
    await refresh();
    return { data: undefined, error: null };
  }

  /**
   * Creates an account with a social provider such as "google" (it must be configured
   * on your server). The provider confirms the email; the user then sets up passkeys.
   */
  async function signUpWithProvider(provider: string): Promise<AuthResult> {
    if (!options.signInMethods.socialProviders.includes(provider))
      return failWith("UNKNOWN_PROVIDER");
    const setup = appUrl(`${options.routes.signIn}?step=setup`);
    return ok(
      await run(() =>
        client.signIn.social({
          provider,
          callbackURL: setup,
          newUserCallbackURL: setup,
          errorCallbackURL: appUrl(options.routes.signIn)
        })
      )
    );
  }

  /** Creates the backup code at the end of sign-up, or a replacement later. Shown once. */
  async function createBackupCode(): Promise<AuthResult<string>> {
    const result = await security<{ code: string }>("backup-code", {});
    if (result.error) return { data: null, error: result.error };
    await refresh();
    return { data: result.data.code, error: null };
  }

  /** Finishes sign-up once both passkeys and the backup code exist. */
  async function finishSetup(): Promise<AuthResult> {
    const result = ok(await security("finish-setup", {}));
    if (!result.error) await refresh();
    return result;
  }

  // ── Passkeys ─────────────────────────────────────────────────────────────

  const passkeysSupported =
    isBrowser && typeof window.PublicKeyCredential === "function";

  /**
   * Signs in with a passkey. Also used right before sensitive changes
   * (email, backup code, deletion) to confirm it's really the user.
   * Pass `autoFill: true` to offer passkeys in an email field's suggestions.
   */
  async function signInWithPasskey(
    settings: { autoFill?: boolean } = {}
  ): Promise<AuthResult> {
    if (!passkeysSupported) return failWith("PASSKEYS_NOT_SUPPORTED");
    const result = await run(() =>
      client.signIn.passkey({ autoFill: settings.autoFill ?? false })
    );
    if (result.error) return { data: null, error: result.error };
    await refresh();
    return { data: undefined, error: null };
  }

  /** Asks for the user's passkey to confirm a sensitive change. */
  function confirmWithPasskey(): Promise<AuthResult> {
    return signInWithPasskey();
  }

  /**
   * Creates a passkey for the signed-in user. If the server wants a fresh sign-in
   * first, asks for an existing passkey, then tries again.
   */
  async function addPasskey(name?: string): Promise<AuthResult<Passkey>> {
    if (!passkeysSupported) return failWith("PASSKEYS_NOT_SUPPORTED");
    const create = () =>
      run(() => client.passkey.addPasskey(name ? { name: name.trim() } : {}));
    let result = await create();
    if (result.error?.code === "SESSION_NOT_FRESH") {
      const confirmed = await confirmWithPasskey();
      if (confirmed.error) return { data: null, error: confirmed.error };
      result = await create();
    }
    if (result.error) return { data: null, error: result.error };
    const list = await listPasskeys();
    const newest = list.data?.[0];
    return newest ? { data: newest, error: null } : failWith("UNKNOWN_ERROR");
  }

  /** Lists the signed-in user's passkeys, newest first. */
  async function listPasskeys(): Promise<AuthResult<Passkey[]>> {
    const result = await run(() =>
      client.passkey.listUserPasskeys({ query: {} })
    );
    if (result.error) return { data: null, error: result.error };
    const passkeys = [...((result.data ?? []) as Passkey[])].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return { data: passkeys, error: null };
  }

  async function renamePasskey(id: string, name: string): Promise<AuthResult> {
    return ok(
      await run(() => client.passkey.updatePasskey({ id, name: name.trim() }))
    );
  }

  /**
   * Removes a passkey. Accounts keep at least two, so the server refuses
   * (PASSKEY_MINIMUM) unless there are three or more: use replacePasskey().
   */
  async function removePasskey(id: string): Promise<AuthResult> {
    return ok(await run(() => client.passkey.deletePasskey({ id })));
  }

  /** Creates a new passkey first, then removes the old one, so there are always two. */
  async function replacePasskey(
    id: string,
    name?: string
  ): Promise<AuthResult<Passkey>> {
    const created = await addPasskey(name);
    if (created.error) return created;
    const removed = await removePasskey(id);
    if (removed.error) return { data: null, error: removed.error };
    return created;
  }

  // ── Account recovery ─────────────────────────────────────────────────────

  /** Emails a code to start recovery. Looks the same whether or not the account exists. */
  async function sendRecoveryCode(email: string): Promise<AuthResult> {
    const cleaned = cleanEmail(email);
    if (!cleaned) return failWith("INVALID_EMAIL");
    return ok(await security("recovery/send-code", { email: cleaned }));
  }

  /** Checks the recovery email code (without using it up). */
  async function checkRecoveryCode(
    email: string,
    code: string
  ): Promise<AuthResult> {
    return ok(
      await security("recovery/check-code", {
        email: cleanEmail(email) ?? email,
        code: code.replace(/\s+/g, "")
      })
    );
  }

  /**
   * Files a recovery request with the email code and the written-down backup code.
   * Resolves with the date a team member can review it.
   */
  async function requestRecovery(
    email: string,
    code: string,
    backupCode: string
  ): Promise<AuthResult<Date>> {
    const result = await security<{ reviewableAt: string }>(
      "recovery/request",
      { email: cleanEmail(email) ?? email, code, backupCode }
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: new Date(result.data.reviewableAt), error: null };
  }

  /**
   * Uses the emailed Account Security Reset code. Removes the old passkeys and
   * signs in, so the user can set up new ones.
   */
  async function redeemResetCode(
    email: string,
    resetCode: string
  ): Promise<AuthResult> {
    const cleaned = cleanEmail(email);
    if (!cleaned) return failWith("INVALID_EMAIL");
    const result = ok(
      await security("recovery/redeem", { email: cleaned, code: resetCode })
    );
    if (!result.error) await refresh();
    return result;
  }

  /**
   * After a failed recovery: "delete" the account now, "cancel-subscription",
   * or "wait" for automatic deletion. Resolves with the deletion date (null once deleted).
   */
  async function giveUpRecovery(
    email: string,
    code: string,
    choice: "delete" | "cancel-subscription" | "wait"
  ): Promise<AuthResult<Date | null>> {
    const result = await security<{ deleteAfter: string | null }>(
      "recovery/give-up",
      { email: cleanEmail(email) ?? email, code, choice }
    );
    if (result.error) return { data: null, error: result.error };
    return {
      data: result.data.deleteAfter ? new Date(result.data.deleteAfter) : null,
      error: null
    };
  }

  // ── Reviewers ────────────────────────────────────────────────────────────

  /** Open recovery requests, for team members who review them. */
  async function listRecoveryRequests(): Promise<
    AuthResult<RecoveryRequestSummary[]>
  > {
    const result = await security<{ requests: RecoveryRequestSummary[] }>(
      "admin/requests"
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: result.data.requests, error: null };
  }

  /** Approves a request after its review wait, which emails the reset code. */
  async function approveRecovery(requestId: string): Promise<AuthResult> {
    return ok(await security("admin/approve", { requestId }));
  }

  /** Denies a request, which schedules the account for deletion. */
  async function denyRecovery(requestId: string): Promise<AuthResult> {
    return ok(await security("admin/deny", { requestId }));
  }

  /**
   * For accounts that can't sign in at all (e.g. older accounts with no passkey):
   * removes their passkeys and emails a reset code right away.
   */
  async function resetUserPasskeys(email: string): Promise<AuthResult> {
    const cleaned = cleanEmail(email);
    if (!cleaned) return failWith("INVALID_EMAIL");
    return ok(await security("admin/reset-user", { email: cleaned }));
  }

  // ── Change email ─────────────────────────────────────────────────────────

  /** Emails a code to the new address. Call confirmWithPasskey() first. */
  async function sendEmailChangeCode(newEmail: string): Promise<AuthResult> {
    const cleaned = cleanEmail(newEmail);
    if (!cleaned) return failWith("INVALID_EMAIL");
    if (cleaned === user.value?.email.toLowerCase())
      return failWith("EMAIL_IS_THE_SAME");
    return ok(
      await run(() => client.emailOtp.requestEmailChange({ newEmail: cleaned }))
    );
  }

  /** Changes the account email once the code sent to the new address is entered. */
  async function changeEmail(
    newEmail: string,
    code: string
  ): Promise<AuthResult> {
    const cleaned = cleanEmail(newEmail);
    if (!cleaned) return failWith("INVALID_EMAIL");
    const otp = code.replace(/\s+/g, "");
    if (!otp) return failWith("INVALID_OTP");

    const result = await run(() =>
      client.emailOtp.changeEmail({ newEmail: cleaned, otp })
    );
    if (result.error) return { data: null, error: result.error };
    await refresh();
    return { data: undefined, error: null };
  }

  // ── Account ──────────────────────────────────────────────────────────────

  /** True when the app supplied `onDataExportRequest`. */
  const canExportData = typeof options.onDataExportRequest === "function";

  /** Asks the app's server to prepare a copy of the user's data. */
  async function requestDataExport(): Promise<AuthResult> {
    const handler = options.onDataExportRequest;
    if (!handler) return failWith("DATA_EXPORT_UNAVAILABLE");
    if (!user.value) return failWith("UNAUTHORIZED");
    try {
      await handler(user.value);
      return { data: undefined, error: null };
    } catch (exception) {
      return fail(exception);
    }
  }

  async function signOut(): Promise<AuthResult> {
    const result = await run(() => client.signOut({}));
    // Clear locally even if the server call failed, so the UI never shows a stale user
    setSession(null);
    return result.error
      ? { data: null, error: result.error }
      : { data: undefined, error: null };
  }

  /** Permanently deletes the account now. Call confirmWithPasskey() first. */
  async function deleteAccount(): Promise<AuthResult> {
    const result = await run(() => client.deleteUser({}));
    if (result.error) return { data: null, error: result.error };
    setSession(null);
    return { data: undefined, error: null };
  }

  /** Deletes the account on a date the user picks. Call confirmWithPasskey() first. */
  async function scheduleDeletion(date: Date): Promise<AuthResult> {
    const result = ok(
      await security("deletion/schedule", { date: date.toISOString() })
    );
    if (!result.error) await refresh();
    return result;
  }

  /** Cancels a scheduled deletion. */
  async function cancelDeletion(): Promise<AuthResult> {
    const result = ok(await security("deletion/cancel", {}));
    if (!result.error) await refresh();
    return result;
  }

  return {
    // State
    user,
    session,
    isLoading,
    isAuthenticated,
    isSetupComplete,
    passkeysSupported,
    canExportData,
    /** The resolved extension options. */
    options: markRaw(options),
    /**
     * The underlying Better Auth client, for anything not covered here.
     * A function because the client can't be stored as reactive state.
     */
    getClient: (): BetterAuthClient => client,

    // Session
    ready,
    refresh,
    hydrate,
    hasRole,
    checkEmail,
    getToken,
    text,

    // Sign in and sign up
    signInWithPasskey,
    confirmWithPasskey,
    startSignUp,
    verifySignUpCode,
    signUpWithProvider,
    createBackupCode,
    finishSetup,

    // Passkeys
    addPasskey,
    listPasskeys,
    renamePasskey,
    removePasskey,
    replacePasskey,

    // Account recovery
    sendRecoveryCode,
    checkRecoveryCode,
    requestRecovery,
    redeemResetCode,
    giveUpRecovery,

    // Reviewers
    listRecoveryRequests,
    approveRecovery,
    denyRecovery,
    resetUserPasskeys,

    // Account
    sendEmailChangeCode,
    changeEmail,
    requestDataExport,
    signOut,
    deleteAccount,
    scheduleDeletion,
    cancelDeletion
  };
});

/** Reads a JWT's expiry time in milliseconds. Unknown expiry counts as expired, so it is fetched again. */
function readExpiry(token: string): number {
  try {
    const payload = token.split(".")[1] ?? "";
    const json = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
    ) as { exp?: unknown };
    return typeof json.exp === "number" ? json.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

/** The Better Auth client, for calls the store doesn't cover. */
export function useBetterAuthClient(): BetterAuthClient {
  return useBetterAuthStore().getClient();
}
