/**
 * Quasar App Extension uninstall script
 * https://quasar.dev/app-extensions/development-guide/uninstall-api
 */

import { existsSync } from "node:fs";

import type { defineUninstallScript } from "#q-app";

const script: Parameters<typeof defineUninstallScript>[0] = api => {
  // The boot file holds the app's own settings, so it is left in place
  const bootFile = ["ts", "js"]
    .map(ext => `src/boot/better-auth.${ext}`)
    .find(file => existsSync(api.resolve.app(file)));
  if (bootFile) {
    api.onExitLog(`You can delete ${bootFile} if you no longer need it.`);
  }
};

// Compiled to dist/ so every version of Quasar CLI can load it
export default script;
