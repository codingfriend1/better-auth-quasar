// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file

import { defineConfig } from "#q-app";

export default defineConfig((/* ctx */) => ({
  boot: [],
  css: ["app.scss"],
  extras: [
    "roboto-font", // optional, you are not bound to it
    "material-icons" // optional, you are not bound to it
  ],

  build: {
    filenameBasedRouting: true,
    vueRouterMode: "history",
    // PLAYGROUND_TURNSTILE_SITE_KEY turns on the bot check (see server/index.ts)
    env: { clientPrefix: "PLAYGROUND_" },
    typescript: {
      strict: true,
      vueShim: true
    }
  },

  framework: {
    // Used by the examples page for "Signed in." messages
    plugins: ["Notify"]
  },

  devServer: {
    open: !process.env.CI
  }
}));
