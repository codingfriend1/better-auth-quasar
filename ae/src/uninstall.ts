/**
 * Quasar App Extension uninstall script
 * https://quasar.dev/app-extensions/development-guide/uninstall-api
 */

import type { defineUninstallScript } from "#q-app";

const script: Parameters<typeof defineUninstallScript>[0] = api => {
  // src/boot/better-auth.ts holds the app's own settings, so it is left in place
  api.onExitLog(
    "You can delete src/boot/better-auth.ts if you no longer need it."
  );
};

// Compiled to dist/ so every version of Quasar CLI can load it
export default script;
