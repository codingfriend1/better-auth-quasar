import { defineBetterAuth } from "quasar-app-extension-better-auth-quasar";

export default defineBetterAuth({
  // The playground's test server (added in step 4)
  baseURL: "http://localhost:8787",
  routes: { afterSignIn: "/account" },
  // Shown to users who turned off email passcodes and lost their passkeys
  supportEmail: "support@example.com",
  jwt: true,
  // Buttons for these appear on the sign-in screen. Each needs credentials on the server
  // (see server/index.ts), otherwise clicking it shows an error.
  signInMethods: {
    socialProviders: ["google", "microsoft", "apple", "github"]
  },
  onDataExportRequest: async user => {
    console.info("Data export requested for", user.email);
  }
});
