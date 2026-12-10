/**
 * Quasar App Extension install script
 * https://quasar.dev/app-extensions/development-guide/install-api
 */

import { existsSync } from "node:fs";

import type { defineInstallScript } from "#q-app";

const script: Parameters<typeof defineInstallScript>[0] = async api => {
  api.compatibleWith("quasar", "^2.16.0");
  api.compatibleWith("@quasar/app-vite", "^2.0.0 || ^3.0.0");

  if (!api.hasPackage("pinia")) {
    api.extendPackageJson({ dependencies: { pinia: "^3.0.0" } });
  }

  // Match the app's language. The templates are plain JavaScript, so they work as either.
  const ext = (await api.hasTypescript()) ? "ts" : "js";
  const findExisting = (path: string) =>
    ["ts", "js"]
      .map(e => `src/${path}.${e}`)
      .find(file => existsSync(api.resolve.app(file)));

  // Quasar's own Pinia setup gives each SSR request its own store and sends state to the browser
  if (!findExisting("stores/index")) {
    api.renderFile(
      "../src/templates/stores/index.ts",
      `src/stores/index.${ext}`
    );
  }

  // Never overwrite the app's existing setup
  const bootFile =
    findExisting("boot/better-auth") ?? `src/boot/better-auth.${ext}`;
  if (!existsSync(api.resolve.app(bootFile))) {
    api.renderFile("../src/templates/boot/better-auth.ts", bootFile, {
      baseURL: "http://localhost:8787"
    });
  }

  api.onExitLog("Better Auth is ready. Next:");
  api.onExitLog(
    `  1. Set baseURL, your Better Auth server's address, in ${bootFile}`
  );
  api.onExitLog(
    "  2. Add <BetterAuthLogin /> to a page at /sign-in and <BetterAuthAccount /> to /account"
  );
  api.onExitLog(
    "  3. Protect pages with route meta: { requiresAuth: true } or { roles: ['admin'] }"
  );
};

// Compiled to dist/ so every version of Quasar CLI can load it
export default script;
