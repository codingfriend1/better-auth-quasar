import { defineBetterAuth } from "quasar-app-extension-better-auth-quasar";

/**
 * Better Auth setup. Every option is described in the
 * quasar-app-extension-better-auth-quasar README.
 */
export default defineBetterAuth({
  // Where your Better Auth server runs
  baseURL: "<%= baseURL %>",

  // Where users who lost their passkeys can write to
  // supportEmail: "support@example.com",

  routes: {
    signIn: "/sign-in",
    account: "/account",
    afterSignIn: "/"
  }
});
