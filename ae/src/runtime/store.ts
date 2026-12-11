import { defineStore } from "pinia";
import {
  computed,
  inject,
  markRaw,
  onScopeDispose,
  shallowRef,
  type InjectionKey
} from "vue";

import { createCaptcha } from "./captcha";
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

/** Remembers, on this device only, that a passkey was used here. Never sent anywhere. */
const PASSKEY_HINT_KEY = "better-auth-quasar:passkey-on-this-device";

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
  const captcha = createCaptcha(options.captcha);
  const client = createClient(options, context.requestHeaders, captcha);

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

  /** Runs a Better Auth call once and returns a friendly result, never throws. */
  async function attempt<T>(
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

  /**
   * Runs a Better Auth call and always returns a friendly result, never throws.
   * When the server wants a recent sign-in, confirms it's the user (the `reauthenticate`
   * option) and tries once more.
   */
  async function run<T>(
    call: () => Promise<ClientResponse<T>>
  ): Promise<AuthResult<T>> {
    const result = await attempt(call);
    if (result.error?.code !== "SESSION_NOT_FRESH") return result;
    if (!options.reauthenticate || !(await reauthenticate())) return result;
    return attempt(call);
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

  // ── Recent sign-in ("sudo mode") ─────────────────────────────────────────

  let confirming: Promise<boolean> | null = null;

  /**
   * Asks the user to prove it's them again, for changes that need a recent sign-in.
   * Uses the `reauthenticate` option: your own confirmation, or a passkey prompt.
   * Resolves true once they have. Calls at the same time share one prompt.
   */
  function reauthenticate(): Promise<boolean> {
    confirming ??= (async () => {
      try {
        const confirm = options.reauthenticate;
        if (typeof confirm === "function") {
          const confirmed = await confirm();
          if (confirmed) await refresh();
          return confirmed;
        }
        const result = await signInWithPasskey();
        return !result.error;
      } catch {
        return false;
      } finally {
        confirming = null;
      }
    })();
    return confirming;
  }

  /**
   * Runs any call on the Better Auth client with the store's handling: a `{ data, error }`
   * result with a friendly message, and the `reauthenticate` retry.
   *
   * ```ts
   * const { data, error } = await auth.call(c => c.listSessions());
   * ```
   */
  function call<T>(
    request: (client: BetterAuthClient) => Promise<ClientResponse<T>>
  ): Promise<AuthResult<T>> {
    return run(() => request(client));
  }

  // ── Bot check ────────────────────────────────────────────────────────────

  /**
   * Shows the bot check's widget inside an element, for when it needs a click.
   * The built-in screens do this for you. Returns a function that detaches it.
   */
  function attachCaptcha(el: HTMLElement): () => void {
    return captcha.attach(el);
  }

  // ── Passcode (emailed one-time code) ─────────────────────────────────────

  /** Emails a one-time passcode. Works for both new and existing accounts. */
  async function sendSignInCode(email: string): Promise<AuthResult> {
    const cleaned = cleanEmail(email);
    if (!cleaned) return failWith("INVALID_EMAIL");
    const result = await run(() =>
      client.emailOtp.sendVerificationOtp({ email: cleaned, type: "sign-in" })
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: undefined, error: null };
  }

  /** Signs in (or creates the account) with the emailed passcode. */
  async function signInWithCode(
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

  // ── Magic link ───────────────────────────────────────────────────────────

  /**
   * Emails a link that signs the user in when opened.
   * After opening it, new users land on the sign-in page to set up a passkey,
   * and errors come back as `?error=CODE` on the sign-in page.
   */
  async function sendSignInLink(
    email: string,
    redirectTo = options.routes.afterSignIn
  ): Promise<AuthResult> {
    if (!options.signInMethods.magicLink) return failWith("UNKNOWN_ERROR");
    const cleaned = cleanEmail(email);
    if (!cleaned) return failWith("INVALID_EMAIL");

    const signInPage = options.routes.signIn;
    const result = await run(() =>
      client.signIn.magicLink({
        email: cleaned,
        callbackURL: appUrl(redirectTo),
        newUserCallbackURL: appUrl(`${signInPage}?step=passkey-setup`),
        errorCallbackURL: appUrl(signInPage)
      })
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: undefined, error: null };
  }

  // ── Social providers ─────────────────────────────────────────────────────

  /** Redirects to a social provider such as "google". It must be configured on your server. */
  async function signInWithProvider(
    provider: string,
    redirectTo = options.routes.afterSignIn
  ): Promise<AuthResult> {
    if (!options.signInMethods.socialProviders.includes(provider))
      return failWith("UNKNOWN_PROVIDER");
    const signInPage = options.routes.signIn;
    const result = await run(() =>
      client.signIn.social({
        provider,
        callbackURL: appUrl(redirectTo),
        newUserCallbackURL: appUrl(`${signInPage}?step=passkey-setup`),
        errorCallbackURL: appUrl(signInPage)
      })
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: undefined, error: null };
  }

  // ── Passkeys ─────────────────────────────────────────────────────────────

  const passkeysSupported =
    isBrowser && typeof window.PublicKeyCredential === "function";

  function readPasskeyHint(): boolean {
    try {
      return isBrowser && window.localStorage.getItem(PASSKEY_HINT_KEY) === "1";
    } catch {
      return false; // storage can be blocked, e.g. in private mode
    }
  }

  function writePasskeyHint(value: boolean) {
    try {
      if (value) window.localStorage.setItem(PASSKEY_HINT_KEY, "1");
      else window.localStorage.removeItem(PASSKEY_HINT_KEY);
    } catch {
      // ignore
    }
    passkeyHint.value = value;
  }

  /**
   * True when a passkey was created or used on this device before.
   * Used to offer "Choose how to sign in" without revealing who has an account.
   */
  const passkeyHint = shallowRef(readPasskeyHint());
  // A computed, not state: it must never be serialized by SSR or overwritten on hydration
  const hasPasskeyOnThisDevice = computed(() => passkeyHint.value);

  // ── Email passcodes on or off ────────────────────────────────────────────

  /** The signed-in user's "Allow one-time passcodes sent to your email" setting. */
  const emailSignInEnabled = computed(
    () => user.value?.emailSignInEnabled !== false
  );

  /**
   * Turns "Allow one-time passcodes sent to your email" on or off. Turning it off
   * needs a passkey (`PASSKEY_REQUIRED` otherwise). Both need a recent sign-in
   * (`SESSION_NOT_FRESH` otherwise).
   */
  async function setEmailSignIn(enabled: boolean): Promise<AuthResult> {
    const result = await run(() =>
      client.updateUser({ emailSignInEnabled: enabled } as never)
    );
    if (result.error) return { data: null, error: result.error };
    await refresh();
    return { data: undefined, error: null };
  }

  /**
   * For your support team (the admin role): turns email passcodes back on for an
   * account, so its owner can sign in with a code and add a new passkey.
   * Uses the admin plugin's listUsers and updateUser.
   */
  async function enableEmailSignInFor(email: string): Promise<AuthResult> {
    const cleaned = cleanEmail(email);
    if (!cleaned) return failWith("INVALID_EMAIL");
    const found = await run(
      () =>
        client.$fetch<{ users: { id: string }[] }>("/admin/list-users", {
          method: "GET",
          query: { filterField: "email", filterValue: cleaned, limit: 1 }
        }) as Promise<{
          data: { users: { id: string }[] } | null;
          error: unknown;
        }>
    );
    if (found.error) return { data: null, error: found.error };
    const userId = found.data.users[0]?.id;
    if (!userId) return failWith("USER_NOT_FOUND");
    const result = await run(() =>
      client.$fetch("/admin/update-user", {
        method: "POST",
        body: { userId, data: { emailSignInEnabled: true } }
      })
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: undefined, error: null };
  }

  /** Signs in with a passkey. Pass `autoFill: true` to show passkeys in the email field's suggestions. */
  async function signInWithPasskey(
    settings: { autoFill?: boolean } = {}
  ): Promise<AuthResult> {
    if (!options.signInMethods.passkey) return failWith("UNKNOWN_ERROR");
    if (!passkeysSupported) return failWith("PASSKEYS_NOT_SUPPORTED");

    const result = await run(() =>
      client.signIn.passkey({ autoFill: settings.autoFill ?? false })
    );
    if (result.error) {
      // The passkey was removed (here or on another device): stop offering it first
      if (result.error.code === "PASSKEY_NOT_FOUND") writePasskeyHint(false);
      return { data: null, error: result.error };
    }
    writePasskeyHint(true);
    await refresh();
    return { data: undefined, error: null };
  }

  /** Creates a passkey for the signed-in user on this device. */
  async function addPasskey(name?: string): Promise<AuthResult> {
    if (!passkeysSupported) return failWith("PASSKEYS_NOT_SUPPORTED");
    const result = await run(() =>
      client.passkey.addPasskey(name ? { name: name.trim() } : {})
    );
    if (result.error) return { data: null, error: result.error };
    writePasskeyHint(true);
    return { data: undefined, error: null };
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
    // Keep the device hint honest: no passkeys means no "Choose how to sign in" screen
    writePasskeyHint(passkeys.length > 0);
    return { data: passkeys, error: null };
  }

  async function renamePasskey(id: string, name: string): Promise<AuthResult> {
    const result = await run(() =>
      client.passkey.updatePasskey({ id, name: name.trim() })
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: undefined, error: null };
  }

  async function removePasskey(id: string): Promise<AuthResult> {
    const result = await run(() => client.passkey.deletePasskey({ id }));
    if (result.error) return { data: null, error: result.error };
    await listPasskeys(); // updates the device hint when the last passkey is removed
    return { data: undefined, error: null };
  }

  // ── Change email ─────────────────────────────────────────────────────────

  /** Emails a passcode to the new address to confirm the change. */
  async function sendEmailChangeCode(newEmail: string): Promise<AuthResult> {
    const cleaned = cleanEmail(newEmail);
    if (!cleaned) return failWith("INVALID_EMAIL");
    if (cleaned === user.value?.email.toLowerCase())
      return failWith("EMAIL_IS_THE_SAME");
    const result = await run(() =>
      client.emailOtp.requestEmailChange({ newEmail: cleaned })
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: undefined, error: null };
  }

  /** Changes the account email once the passcode sent to the new address is entered. */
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

  /**
   * Deletes the account, or starts deleting it. Needs a recent sign-in
   * (`SESSION_NOT_FRESH` otherwise).
   *
   * When the server confirms deletions by email (`user.deleteUser.sendDeleteAccountVerification`),
   * nothing is deleted yet: the result has `emailSent: true`, the person stays signed in, and
   * the account goes when they open the emailed link. The link then sends them to
   * `callbackURL`, which must be an origin the server trusts.
   */
  async function deleteAccount({
    callbackURL
  }: { callbackURL?: string } = {}): Promise<
    AuthResult<{ emailSent: boolean }>
  > {
    const result = await run(() =>
      client.deleteUser(callbackURL ? { callbackURL } : {})
    );
    if (result.error) return { data: null, error: result.error };
    const reply = result.data as { message?: string } | null | undefined;
    if (reply?.message === "Verification email sent") {
      return { data: { emailSent: true }, error: null };
    }
    writePasskeyHint(false);
    setSession(null);
    return { data: { emailSent: false }, error: null };
  }

  return {
    // State
    user,
    session,
    isLoading,
    isAuthenticated,
    hasPasskeyOnThisDevice,
    emailSignInEnabled,
    passkeysSupported,
    canExportData,
    /** True when a bot check runs before emails are sent (the `captcha` option). */
    captchaEnabled: captcha.enabled,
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
    call,
    reauthenticate,
    attachCaptcha,

    // Sign in
    sendSignInCode,
    signInWithCode,
    sendSignInLink,
    signInWithPasskey,
    signInWithProvider,

    // Passkeys
    addPasskey,
    listPasskeys,
    renamePasskey,
    removePasskey,

    // Account
    setEmailSignIn,
    sendEmailChangeCode,
    changeEmail,
    requestDataExport,
    signOut,
    deleteAccount,

    // Support team
    enableEmailSignInFor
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
