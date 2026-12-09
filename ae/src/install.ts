/**
 * Quasar App Extension install script
 * https://quasar.dev/app-extensions/development-guide/install-api
 */

import { existsSync } from "node:fs";

import { defineInstallScript } from "#q-app";

export default defineInstallScript(api => {
  api.compatibleWith("quasar", "^2.16.0");
  api.compatibleWith("@quasar/app-vite", "^3.5.0");

  if (!api.hasPackage("pinia")) {
    api.extendPackageJson({ dependencies: { pinia: "^3.0.0" } });
  }

  // Quasar's own Pinia setup gives each SSR request its own store and sends state to the browser
  const hasStores = ["ts", "js"].some(ext =>
    existsSync(api.resolve.src(`stores/index.${ext}`))
  );
  if (!hasStores) {
    api.renderFile("./templates/stores/index.ts", "src/stores/index.ts");
  }

  // Never overwrite the app's existing setup
  const hasBootFile = ["ts", "js"].some(ext =>
    existsSync(api.resolve.src(`boot/better-auth.${ext}`))
  );
  if (!hasBootFile) {
    api.renderFile(
      "./templates/boot/better-auth.ts",
      "src/boot/better-auth.ts",
      {
        baseURL: api.prompts.baseURL ?? "http://localhost:3000"
      }
    );
  }

  api.onExitLog("Better Auth is ready. Next:");
  api.onExitLog(
    "  1. Add <BetterAuthLogin /> to a page at /sign-in and <BetterAuthAccount /> to /account"
  );
  api.onExitLog(
    "  2. Protect pages with route meta: { requiresAuth: true } or { roles: ['admin'] }"
  );
  api.onExitLog("  Settings live in src/boot/better-auth.ts");
});
