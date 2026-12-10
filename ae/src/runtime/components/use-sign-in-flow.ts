import {
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  reactive,
  shallowRef,
  toValue,
  watch,
  type InjectionKey,
  type MaybeRefOrGetter
} from "vue";
import { useRoute, useRouter } from "vue-router";

import { toAuthError, type AuthResult } from "../errors";
import { afterSignInPath } from "../guards";
import { useBetterAuthStore, type Passkey } from "../store";
import { useAuthAction } from "./use-auth-action";
import { usePasskeysAvailable } from "./use-passkeys-available";

/** The screens of the sign-in flow. */
export type SignInStep =
  // Signing in and creating an account
  | "sign-in"
  | "sign-up"
  | "verify-email"
  // Setting up a new account (also after a reset)
  | "create-passkey"
  | "name-passkey"
  | "create-backup-key"
  | "name-backup-key"
  | "backup-code"
  // Lost your passkeys?
  | "recovery-email"
  | "recovery-verify"
  | "recovery-backup-code"
  | "recovery-submitted"
  | "reset-code"
  | "recovery-failed";

/** Which step of the three-step setup a screen belongs to. */
export const setupSteps: Partial<Record<SignInStep, number>> = {
  "create-passkey": 1,
  "name-passkey": 1,
  "create-backup-key": 2,
  "name-backup-key": 2,
  "backup-code": 3
};

export interface SignInFlowOptions {
  /** The first screen. Default: "sign-in". */
  view?: MaybeRefOrGetter<"sign-in" | "sign-up">;
  /**
   * Go to the next page when done (the page that asked for sign-in, or `routes.afterSignIn`).
   * Set to false to handle `onSignedIn` yourself, e.g. inside a dialog. Default: true.
   */
  redirect?: MaybeRefOrGetter<boolean>;
  /** Social providers to offer on the create account screen. Default: the `signInMethods.socialProviders` option. */
  providers?: MaybeRefOrGetter<string[] | undefined>;
  /** Called once the user is signed in and has finished setting up. */
  onSignedIn?: () => void;
}

export type SignInFlow = ReturnType<typeof useSignInFlow>;

const flowKey: InjectionKey<SignInFlow> = Symbol(
  "better-auth-quasar-sign-in-flow"
);

/**
 * The whole sign-in, sign-up and recovery flow without any markup: which screen is
 * showing, the email, errors, and every action. The screens placed in this
 * component's template use it automatically.
 *
 * Use it to build your own layout:
 *
 *   const flow = useSignInFlow();
 *   // template: <SignInScreen v-if="flow.step === 'sign-in'" /> ...
 */
export function useSignInFlow(options: SignInFlowOptions = {}) {
  const auth = useBetterAuthStore();
  const router = useRouter();
  const route = useRoute();
  const action = useAuthAction();

  const firstView = () => toValue(options.view) ?? "sign-in";
  const shouldRedirect = () => toValue(options.redirect) ?? true;

  const step = shallowRef<SignInStep>(firstView());
  /** The email typed on the sign-up, recovery or reset screen. */
  const email = shallowRef("");
  /** The emailed recovery code, kept for the next recovery steps. */
  const recoveryCode = shallowRef("");
  /** The passkey being named. */
  const newPasskey = shallowRef<Passkey | null>(null);
  /** The backup code to write down. Exists only in memory, only until the user finishes. */
  const backupCode = shallowRef<string | null>(null);
  /** When a recovery request can be reviewed. */
  const reviewableAt = shallowRef<Date | null>(null);
  /** When the account will be deleted, after giving up on recovery. */
  const deleteAfter = shallowRef<Date | null>(null);
  /** The reset code from the emailed link, if the user came from it. */
  const resetCode = shallowRef("");

  const offerPasskey = usePasskeysAvailable();
  const redirectTo = computed(() => afterSignInPath(route, auth.options));

  function go(next: SignInStep) {
    action.clear();
    step.value = next;
  }

  /** Back to where the email was typed. */
  function back() {
    if (step.value === "recovery-verify") go("recovery-email");
    else if (step.value === "verify-email") go("sign-up");
    else go(firstView());
  }

  function clearEmailError() {
    if (action.error.value?.code === "INVALID_EMAIL") action.clear();
  }

  /** Runs an action and shows its error; returns true when it worked. */
  async function attempt(
    name: string,
    call: () => Promise<AuthResult<unknown>>
  ): Promise<boolean> {
    const result = await action.run(name, call);
    return !!result && !result.error;
  }

  function checkedEmail(): boolean {
    const checked = auth.checkEmail(email.value);
    if (checked.error) {
      action.error.value = checked.error;
      return false;
    }
    email.value = checked.data;
    return true;
  }

  // ── Sign in ───────────────────────────────────────────────────────────────

  async function signInWithPasskey() {
    if (await attempt("passkey", () => auth.signInWithPasskey()))
      await afterSignIn();
  }

  /** Signed in: finish, or carry on with setup if it isn't done. */
  async function afterSignIn() {
    if (auth.isSetupComplete) finish();
    else await resumeSetup();
  }

  // ── Sign up ───────────────────────────────────────────────────────────────

  async function continueWithEmail() {
    if (!checkedEmail()) return;
    action.clear();
    if (await attempt("email", () => auth.startSignUp(email.value)))
      go("verify-email");
  }

  function signUpWithProvider(provider: string) {
    return action.run(provider, () => auth.signUpWithProvider(provider));
  }

  /** For PasscodeScreen: checks the code on the sign-up or recovery screen. */
  async function verifyCode(code: string): Promise<AuthResult> {
    if (step.value === "recovery-verify") {
      const result = await auth.checkRecoveryCode(email.value, code);
      if (!result.error) {
        recoveryCode.value = code;
        go("recovery-backup-code");
      }
      return result;
    }
    const result = await auth.verifySignUpCode(email.value, code);
    if (!result.error) await resumeSetup();
    return result;
  }

  /** For PasscodeScreen: sends a new code. */
  function resendCode(): Promise<AuthResult> {
    return step.value === "recovery-verify"
      ? auth.sendRecoveryCode(email.value)
      : auth.startSignUp(email.value);
  }

  /** Picks up setup where it stopped, from what the server already has. */
  async function resumeSetup() {
    const passkeys = await auth.listPasskeys();
    const count = passkeys.data?.length ?? 0;
    if (count === 0) go("create-passkey");
    else if (count === 1) go("create-backup-key");
    else await showBackupCode();
  }

  async function createPasskey() {
    const backup = step.value === "create-backup-key";
    const result = await action.run("passkey", () => auth.addPasskey());
    if (!result || result.error) return;
    newPasskey.value = result.data;
    go(backup ? "name-backup-key" : "name-passkey");
  }

  async function namePasskey(name: string) {
    const passkey = newPasskey.value;
    const backup = step.value === "name-backup-key";
    if (passkey && name.trim()) {
      const renamed = await attempt("name", () =>
        auth.renamePasskey(passkey.id, name)
      );
      if (!renamed) return;
    }
    newPasskey.value = null;
    if (backup) await showBackupCode();
    else go("create-backup-key");
  }

  async function showBackupCode() {
    const result = await action.run("backup-code", () =>
      auth.createBackupCode()
    );
    if (!result || result.error) return;
    backupCode.value = result.data;
    go("backup-code");
  }

  async function finishSetup() {
    if (await attempt("finish", () => auth.finishSetup())) {
      backupCode.value = null;
      finish();
    }
  }

  // ── Lost your passkeys? ───────────────────────────────────────────────────

  function startRecovery() {
    go("recovery-email");
  }

  async function sendRecoveryCode() {
    if (!checkedEmail()) return;
    action.clear();
    if (await attempt("email", () => auth.sendRecoveryCode(email.value)))
      go("recovery-verify");
  }

  async function submitBackupCode(code: string) {
    const result = await action.run("recover", () =>
      auth.requestRecovery(email.value, recoveryCode.value, code)
    );
    if (!result) return;
    if (result.error) {
      // Out of tries: the user can still choose what happens to the account
      if (result.error.code === "TOO_MANY_ATTEMPTS") go("recovery-failed");
      return;
    }
    reviewableAt.value = result.data;
    go("recovery-submitted");
  }

  function noBackupCode() {
    go("recovery-failed");
  }

  async function redeemResetCode(code: string) {
    if (!checkedEmail()) return;
    if (await attempt("reset", () => auth.redeemResetCode(email.value, code))) {
      resetCode.value = "";
      await resumeSetup();
    }
  }

  async function giveUp(choice: "delete" | "cancel-subscription" | "wait") {
    const result = await action.run(choice, () =>
      auth.giveUpRecovery(email.value, recoveryCode.value, choice)
    );
    if (!result || result.error) return;
    deleteAfter.value = result.data;
    const date = result.data ? formatDate(result.data) : "";
    action.notice.value =
      choice === "delete"
        ? auth.text("recoveryFailed.deleted")
        : choice === "cancel-subscription"
          ? auth.text("recoveryFailed.subscriptionCancelled", { date })
          : auth.text("recoveryFailed.waitBody", { date });
  }

  function finish() {
    options.onSignedIn?.();
    if (shouldRedirect()) void router.replace(redirectTo.value);
  }

  // ── Passkey suggestions in the email field (browser autofill) ─────────────

  let autoFillActive = false;

  async function startPasskeyAutoFill() {
    if (!offerPasskey.value || autoFillActive) return;
    const available =
      await window.PublicKeyCredential.isConditionalMediationAvailable?.();
    if (!available) return;
    autoFillActive = true;
    // Waits quietly until the user picks a passkey from the email field's suggestions
    const result = await auth.signInWithPasskey({ autoFill: true });
    autoFillActive = false;
    if (!result.error) await afterSignIn();
  }

  onMounted(async () => {
    await auth.ready();
    const query = route.query;

    // Signed in but setup isn't finished (e.g. a social sign-up, or a refresh mid-setup)
    if (auth.isAuthenticated && !auth.isSetupComplete) {
      await resumeSetup();
    } else if (auth.isAuthenticated && shouldRedirect()) {
      // Already signed in (e.g. opened the sign-in page from a bookmark): move on
      void router.replace(redirectTo.value);
      return;
    } else if (query.step === "reset-code") {
      // From the Account Security Reset email: the code is in the #fragment
      if (typeof query.email === "string") email.value = query.email;
      const fromLink = new URLSearchParams(route.hash.slice(1)).get("code");
      if (fromLink) resetCode.value = fromLink;
      void router.replace({ query: {}, hash: "" });
      go("reset-code");
    }

    // Errors coming back from a social provider (?error=CODE)
    const code = query.error;
    if (typeof code === "string" && code) {
      action.error.value = toAuthError({ code }, auth.options);
      const { error: _removed, ...rest } = query;
      void router.replace({ query: rest });
    }
    if (step.value === "sign-up") void startPasskeyAutoFill();
  });

  watch(step, next => {
    if (next === "sign-up") void startPasskeyAutoFill();
  });

  onBeforeUnmount(() => {
    autoFillActive = false;
  });

  function formatDate(value: Date) {
    return value.toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  }

  const flow = reactive({
    /** The screen to show. */
    step,
    /** 1, 2 or 3 during account setup, otherwise null. */
    setupStep: computed(() => setupSteps[step.value] ?? null),
    /** The email typed on the sign-up, recovery or reset screen. */
    email,
    /** The passkey being named. */
    newPasskey,
    /** The backup code to write down, during setup. */
    backupCode,
    /** When a recovery request can be reviewed. */
    reviewableAt,
    /** When the account will be deleted, after giving up on recovery. */
    deleteAfter,
    /** A reset code from the emailed link, to fill in. */
    resetCode,
    /** Name of the action in progress, or null. */
    busy: action.busy,
    /** The latest error, with a message ready to show. */
    error: action.error,
    /** A short confirmation, e.g. "We sent a new code." */
    notice: action.notice,
    /** True when this browser can use passkeys (false during SSR). */
    offerPasskey,
    /** Social providers to show on the create account screen. */
    providers: computed(
      () =>
        toValue(options.providers) ?? auth.options.signInMethods.socialProviders
    ),
    /** Where the user goes after signing in. */
    redirectTo,
    formatDate,
    go,
    back,
    clearEmailError,
    signInWithPasskey,
    continueWithEmail,
    signUpWithProvider,
    verifyCode,
    resendCode,
    createPasskey,
    namePasskey,
    finishSetup,
    startRecovery,
    sendRecoveryCode,
    submitBackupCode,
    noBackupCode,
    redeemResetCode,
    giveUp,
    finish
  });

  provide(flowKey, flow);
  return flow;
}

/** The flow from the nearest component that called useSignInFlow(). */
export function useSignInFlowFromParent(): SignInFlow | null;
export function useSignInFlowFromParent(required: string): SignInFlow;
export function useSignInFlowFromParent(required?: string) {
  const flow = inject(flowKey, null);
  if (!flow && required) {
    throw new Error(
      `[better-auth-quasar] <${required}> must be placed inside <BetterAuthLogin> or a component that calls useSignInFlow().`
    );
  }
  return flow;
}
