import { defineBoot } from "#q-app";
import { createPinia, setActivePinia, type Pinia } from "pinia";

import { installRouteGuards } from "./guards";
import { resolveOptions, type BetterAuthQuasarOptions } from "./options";
import { betterAuthContextKey, useBetterAuthStore } from "./store";

/**
 * Sets up Better Auth for your app. Use it as the default export of a boot file:
 *
 * ```ts
 * // src/boot/better-auth.ts
 * import { defineBetterAuth } from "quasar-app-extension-better-auth-quasar";
 *
 * export default defineBetterAuth({
 *   baseURL: "https://api.example.com"
 * });
 * ```
 *
 * Then protect pages with route meta:
 *
 * ```ts
 * { path: "/account", meta: { requiresAuth: true } }
 * { path: "/admin", meta: { roles: ["admin"] } }
 * ```
 */
export function defineBetterAuth(userOptions: BetterAuthQuasarOptions = {}) {
  const options = resolveOptions(userOptions);

  return defineBoot(async params => {
    // `store` and `ssrContext` only exist when the app uses Pinia or SSR
    const { app, router, store, ssrContext } = params as typeof params &
      OptionalBootParams;

    const pinia = choosePinia(app, store, Boolean(ssrContext));

    app.provide(betterAuthContextKey, {
      options,
      ...(ssrContext
        ? { requestHeaders: forwardedHeaders(ssrContext.req.headers) }
        : {})
    });

    const auth = useBetterAuthStore(pinia);

    if (options.routeGuards) installRouteGuards(router, auth, options);

    if (ssrContext) {
      // Load the session on the server so the first render is already correct
      await auth.ready();
    } else {
      // Reuse the session the server sent, if any
      auth.hydrate();
    }
  });
}

interface OptionalBootParams {
  store?: unknown;
  ssrContext?: {
    req: { headers: Record<string, string | string[] | undefined> };
  } | null;
}

interface AppLike {
  use: (plugin: Pinia) => unknown;
  config: { globalProperties: { $pinia?: Pinia } };
}

/**
 * Uses the app's Pinia. Never falls back to a shared Pinia on the server,
 * because that would let one visitor's session show up for another.
 */
function choosePinia(app: AppLike, store: unknown, isServer: boolean): Pinia {
  if (store) return store as Pinia;
  const installed = app.config.globalProperties.$pinia;
  if (installed) return installed;
  if (isServer) {
    throw new Error(
      "[better-auth-quasar] SSR needs Quasar's Pinia setup. Create src/stores/index.ts that exports " +
        "defineStore(() => createPinia()) from '#q-app' (`quasar ext invoke better-auth-quasar` does it for you)."
    );
  }
  const pinia = createPinia();
  app.use(pinia);
  setActivePinia(pinia);
  return pinia;
}

/** Only the cookie is forwarded; nothing else from the visitor's request leaves the server. */
function forwardedHeaders(
  headers: Record<string, string | string[] | undefined>
): Record<string, string> {
  const cookie = headers.cookie;
  if (!cookie) return {};
  return { cookie: Array.isArray(cookie) ? cookie.join("; ") : cookie };
}
