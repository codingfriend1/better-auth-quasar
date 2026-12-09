/**
 * Quasar App Extension index/runner script
 * (runs on each dev/build)
 *
 * Docs: https://quasar.dev/app-extensions/development-guide/index-api
 */

import { existsSync } from "node:fs";

import { defineIndexScript } from "#q-app";

export default defineIndexScript(api => {
  api.compatibleWith("quasar", "^2.16.0");
  api.compatibleWith("@quasar/app-vite", "^3.5.0");

  api.extendQuasarConf(conf => {
    conf.boot ??= [];

    // Run the app's src/boot/better-auth file automatically, so it never needs adding by hand
    const hasBootFile = ["ts", "js"].some(ext =>
      existsSync(api.resolve.src(`boot/better-auth.${ext}`))
    );
    const alreadyListed = conf.boot.some(
      entry =>
        (typeof entry === "string" ? entry : entry.path) === "better-auth"
    );
    if (hasBootFile && !alreadyListed) conf.boot.unshift("better-auth");

    // Registers <BetterAuthLogin> and <BetterAuthAccount> everywhere
    conf.boot.push(
      "~quasar-app-extension-better-auth-quasar/src/runtime/boot.register.ts"
    );
  });
});
