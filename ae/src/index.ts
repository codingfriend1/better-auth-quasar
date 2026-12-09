/**
 * Quasar App Extension index/runner script
 * (runs on each dev/build)
 *
 * Docs: https://quasar.dev/app-extensions/development-guide/index-api
 */

import { existsSync } from "node:fs";

import type { defineIndexScript } from "#q-app";

const PACKAGE = "quasar-app-extension-better-auth-quasar";

const script: Parameters<typeof defineIndexScript>[0] = api => {
  api.compatibleWith("quasar", "^2.16.0");
  api.compatibleWith("@quasar/app-vite", "^2.0.0 || ^3.0.0");

  api.extendViteConf(viteConf => {
    // The package ships its .vue and .ts source. Vite compiles it like the app's own code
    // instead of pre-bundling it, which can't handle .vue files.
    viteConf.optimizeDeps ??= {};
    viteConf.optimizeDeps.exclude = [
      ...(viteConf.optimizeDeps.exclude ?? []),
      PACKAGE
    ];
    // Its own dependencies are still pre-bundled, for a fast dev server
    viteConf.optimizeDeps.include = [
      ...(viteConf.optimizeDeps.include ?? []),
      `${PACKAGE} > better-auth/client`,
      `${PACKAGE} > better-auth/client/plugins`,
      `${PACKAGE} > @better-auth/passkey/client`
    ];

    // SSR: compile it too, rather than loading the .vue files with Node
    viteConf.ssr ??= {};
    const { noExternal } = viteConf.ssr;
    if (noExternal !== true) {
      viteConf.ssr.noExternal = [
        ...(noExternal === undefined
          ? []
          : Array.isArray(noExternal)
            ? noExternal
            : [noExternal]),
        PACKAGE
      ];
    }
  });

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
    conf.boot.push(`~${PACKAGE}/src/runtime/boot.register.ts`);
  });
};

// Compiled to dist/ so every version of Quasar CLI can load it
export default script;
