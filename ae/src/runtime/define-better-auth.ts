import { createPinia, setActivePinia, type Pinia } from "pinia";
import type { App } from "vue";
import type { Router } from "vue-router";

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

  // A plain boot function (no Quasar import), so it works with every Quasar CLI version
  return async ({ app, router, store, ssrContext }: BootParams) => {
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
  };
}

/** What Quasar passes to a boot file. `store` and `ssrContext` only exist with Pinia or SSR. */
interface BootParams {
  app: App;
  router: Router;
  store?: unknown;
  ssrContext?: {
    req: { headers: Record<string, string | string[] | undefined> };
  } | null;
}

/**
 * Uses the app's Pinia. Never falls back to a shared Pinia on the server,
 * because that would let one visitor's session show up for another.
 */
function choosePinia(app: App, store: unknown, isServer: boolean): Pinia {
  if (store) return store as Pinia;
  const installed = app.config.globalProperties.$pinia;
  if (installed) return installed;
  if (isServer) {
    throw new Error(
      "[better-auth-quasar] SSR needs Quasar's Pinia setup. Create src/stores/index.ts (or .js) with " +
        "`export default () => createPinia()` (`quasar ext invoke better-auth-quasar` does it for you)."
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
