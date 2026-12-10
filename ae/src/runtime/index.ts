/**
 * Public API of better-auth-quasar.
 * Import everything from "quasar-app-extension-better-auth-quasar".
 */
export { defineBetterAuth } from "./define-better-auth";
export {
  useBetterAuthStore,
  useBetterAuthClient,
  type AuthSession,
  type Passkey
} from "./store";
export {
  useBetterAuthAdmin,
  type AdminUser,
  type ListUsersQuery,
  type UserList
} from "./admin";
export type { CaptchaOptions, CaptchaProvider } from "./captcha";
export { defaultMessages } from "./messages";
export type { AuthError, AuthResult, ErrorMessageSource } from "./errors";
export type { AuthUser, BetterAuthQuasarOptions, UiOptions } from "./options";
export type { BetterAuthClient } from "./client";

// Ready-made components
export { default as BetterAuthLogin } from "./components/BetterAuthLogin.vue";
export { default as BetterAuthAccount } from "./components/BetterAuthAccount.vue";

// Pieces for building your own layout
export {
  useSignInFlow,
  type SignInFlow,
  type SignInFlowOptions,
  type SignInStep
} from "./components/use-sign-in-flow";
export { provideUi, useUi, type ButtonKind } from "./components/use-ui";
export { useAuthAction } from "./components/use-auth-action";
export { providerLook, providerLooks } from "./components/providers";
export { default as SignInScreen } from "./components/SignInScreen.vue";
export { default as ChooseMethodScreen } from "./components/ChooseMethodScreen.vue";
export { default as PasscodeScreen } from "./components/PasscodeScreen.vue";
export { default as LinkSentScreen } from "./components/LinkSentScreen.vue";
export { default as PasskeySetupScreen } from "./components/PasskeySetupScreen.vue";
export { default as ProviderButton } from "./components/ProviderButton.vue";
export { default as AccountSection } from "./components/AccountSection.vue";
export { default as AccountEmail } from "./components/AccountEmail.vue";
export { default as AccountPasskeys } from "./components/AccountPasskeys.vue";
export { default as AccountEmailSignIn } from "./components/AccountEmailSignIn.vue";
export { default as AccountData } from "./components/AccountData.vue";
export { default as AccountActions } from "./components/AccountActions.vue";
export { default as AuthView } from "./components/AuthView.vue";
export { default as AuthDialog } from "./components/AuthDialog.vue";
export { default as AuthAlert } from "./components/AuthAlert.vue";
export { default as CaptchaSlot } from "./components/CaptchaSlot.vue";
