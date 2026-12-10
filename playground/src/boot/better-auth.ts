import { defineBetterAuth } from "quasar-app-extension-better-auth-quasar";

export default defineBetterAuth({
  // The playground's test server (added in step 4)
  baseURL: "http://localhost:8787",
  routes: { afterSignIn: "/account" },
  // Shown to users who turned off email passcodes and lost their passkeys
  jwt: true,
  // Buttons for these appear on the sign-in screen. Each needs credentials on the server
  // (see server/index.ts), otherwise clicking it shows an error.
  signInMethods: {
    socialProviders: ["google", "microsoft", "apple", "github"]
  },
  // A bot check before sign-in emails, when started with PLAYGROUND_TURNSTILE_SITE_KEY
  // (see server/index.ts)
  captcha: {
    provider: "cloudflare-turnstile",
    siteKey: import.meta.env.PLAYGROUND_TURNSTILE_SITE_KEY
  },
  // Changes that need a recent sign-in ask for the passkey, then go ahead
  reauthenticate: "passkey",
  onDataExportRequest: async user => {
    console.info("Data export requested for", user.email);
  }
});
