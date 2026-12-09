/**
 * Quasar App Extension uninstall script
 * https://quasar.dev/app-extensions/development-guide/uninstall-api
 */

import { defineUninstallScript } from "#q-app";

export default defineUninstallScript(api => {
  // src/boot/better-auth.ts holds the app's own settings, so it is left in place
  api.onExitLog(
    "You can delete src/boot/better-auth.ts if you no longer need it."
  );
});
