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
export { defaultMessages } from "./messages";
export type { AuthError, AuthResult } from "./errors";
export type { AuthUser, BetterAuthQuasarOptions } from "./options";
export type { BetterAuthClient } from "./client";
export { default as BetterAuthLogin } from "./components/BetterAuthLogin.vue";
export { default as BetterAuthAccount } from "./components/BetterAuthAccount.vue";
