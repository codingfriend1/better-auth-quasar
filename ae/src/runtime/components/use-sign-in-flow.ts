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

import { toAuthError } from "../errors";
import { afterSignInPath } from "../guards";
import { useBetterAuthStore } from "../store";
import { useAuthAction } from "./use-auth-action";
import { usePasskeysAvailable } from "./use-passkeys-available";

/** The screens of the sign-in flow, in the order a user usually meets them. */
export type SignInStep =
  | "sign-in"
  | "sign-up"
  | "choose-method"
  | "lost-passkeys"
  | "passcode"
  | "link-sent"
  | "passkey-setup";

export interface SignInFlowOptions {
  /** The first screen. Default: "sign-in". */
  view?: MaybeRefOrGetter<"sign-in" | "sign-up">;
  /**
   * Go to the next page when done (the page that asked for sign-in, or `routes.afterSignIn`).
   * Set to false to handle `onSignedIn` yourself, e.g. inside a dialog. Default: true.
   */
  redirect?: MaybeRefOrGetter<boolean>;
  /** Social providers to offer here. Default: the `signInMethods.socialProviders` option. */
  providers?: MaybeRefOrGetter<string[] | undefined>;
  /** Called once the user is signed in and has finished any optional steps. */
  onSignedIn?: () => void;
}

export type SignInFlow = ReturnType<typeof useSignInFlow>;

const flowKey: InjectionKey<SignInFlow> = Symbol(
  "better-auth-quasar-sign-in-flow"
);

/**
 * The whole sign-in flow without any markup: which screen is showing, the email,
 * errors, and every action. The screens (SignInScreen, PasscodeScreen, ...) placed
 * in this component's template use it automatically.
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

  const step = shallowRef<SignInStep>(
    // A new user arriving from a magic link or social sign-in
    route.query.step === "passkey-setup" && auth.isAuthenticated
      ? "passkey-setup"
      : firstView()
  );
  const email = shallowRef("");
  /** Where "Use a different email" returns to. */
  const lastEmailStep = shallowRef<"sign-in" | "sign-up">(firstView());

  const offerPasskey = usePasskeysAvailable();
  const redirectTo = computed(() => afterSignInPath(route, auth.options));

  function go(next: SignInStep) {
    action.clear();
    if (next === "sign-in" || next === "sign-up") lastEmailStep.value = next;
    step.value = next;
  }

  /** Back to the screen where the email was typed. */
  function back() {
    go(lastEmailStep.value);
  }

  function clearEmailError() {
    if (action.error.value?.code === "INVALID_EMAIL") action.clear();
  }

  /** Checks the email, then offers a passkey (if used on this device before) or sends a passcode. */
  async function continueWithEmail() {
    // Catch typos here, while the email field is still on screen
    const checked = auth.checkEmail(email.value);
    if (checked.error) {
      action.error.value = checked.error;
      return;
    }
    email.value = checked.data;
    action.clear();

    // This account turned off email passcodes: passkeys only, no choice to make
    if (step.value === "sign-in" && auth.isPasskeyOnly(email.value)) {
      go("choose-method");
      return;
    }
    if (
      step.value === "sign-in" &&
      offerPasskey.value &&
      auth.hasPasskeyOnThisDevice
    ) {
      go("choose-method");
      return;
    }
    await sendCode();
  }

  async function sendCode() {
    const result = await action.run("email", () =>
      auth.sendSignInCode(email.value)
    );
    if (result && !result.error) go("passcode");
  }

  function resendCode() {
    return auth.sendSignInCode(email.value);
  }

  async function verifyCode(code: string) {
    const result = await auth.signInWithCode(email.value, code);
    if (!result.error) await afterPasscodeSignIn();
    return result;
  }

  /** New users, and users without a passkey, are offered one. */
  async function afterPasscodeSignIn() {
    if (offerPasskey.value) {
      const passkeys = await auth.listPasskeys();
      if (passkeys.data?.length === 0) {
        go("passkey-setup");
        return;
      }
    }
    finish();
  }

  async function signInWithPasskey() {
    const result = await action.run("passkey", () => auth.signInWithPasskey());
    if (result && !result.error) finish();
  }

  function signInWithProvider(provider: string) {
    return action.run(provider, () =>
      auth.signInWithProvider(provider, redirectTo.value)
    );
  }

  async function sendLink() {
    const result = await action.run("link", () =>
      auth.sendSignInLink(email.value, redirectTo.value)
    );
    if (result && !result.error) go("link-sent");
  }

  async function resendLink() {
    const result = await action.run("link", () =>
      auth.sendSignInLink(email.value, redirectTo.value)
    );
    if (result && !result.error) action.notice.value = auth.text("link.resent");
  }

  async function createPasskey() {
    const result = await action.run("passkey", () => auth.addPasskey());
    if (result && !result.error) finish();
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
    if (!result.error) finish();
  }

  onMounted(async () => {
    // Already signed in (e.g. opened the sign-in page from a bookmark): move on
    if (step.value === "sign-in" || step.value === "sign-up") {
      await auth.ready();
      if (auth.isAuthenticated && shouldRedirect()) {
        void router.replace(redirectTo.value);
        return;
      }
    }
    // Errors coming back from a magic link or social sign-in (?error=CODE)
    const code = route.query.error;
    if (typeof code === "string" && code) {
      action.error.value = toAuthError({ code }, auth.options);
      // Remove it from the address bar so a refresh doesn't show it again
      const { error: _removed, ...query } = route.query;
      void router.replace({ query });
    }
    if (step.value === "sign-in") void startPasskeyAutoFill();
  });

  watch(step, next => {
    if (next === "sign-in") void startPasskeyAutoFill();
  });

  onBeforeUnmount(() => {
    autoFillActive = false;
  });

  const flow = reactive({
    /** The screen to show. */
    step,
    /** The email typed on the first screen. */
    email,
    /** Name of the action in progress ("email", "passkey", "link", or a provider), or null. */
    busy: action.busy,
    /** The latest error, with a message ready to show. */
    error: action.error,
    /** A short confirmation, e.g. "We sent a new link." */
    notice: action.notice,
    /** True when this browser can use passkeys (false during SSR). */
    offerPasskey,
    /** The typed email's account turned off email passcodes (as known on this device). */
    passkeyOnly: computed(() => auth.isPasskeyOnly(email.value)),
    /** Social providers to show: the `providers` option, or `signInMethods.socialProviders`. */
    providers: computed(
      () =>
        toValue(options.providers) ?? auth.options.signInMethods.socialProviders
    ),
    /** Where the user goes after signing in. */
    redirectTo,
    go,
    back,
    clearEmailError,
    continueWithEmail,
    sendCode,
    resendCode,
    verifyCode,
    signInWithPasskey,
    signInWithProvider,
    sendLink,
    resendLink,
    createPasskey,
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
