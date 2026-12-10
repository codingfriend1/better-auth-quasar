import { watch } from "vue";
import type { RouteLocationNormalized, Router } from "vue-router";

import type { ResolvedOptions } from "./options";
import type { useBetterAuthStore } from "./store";

declare module "vue-router" {
  interface RouteMeta {
    /** Only signed-in users can open this page. Others are sent to the sign-in page. */
    requiresAuth?: boolean;
    /** Only users with at least one of these roles can open this page. Implies `requiresAuth`. */
    roles?: string[];
  }
}

type AuthStore = ReturnType<typeof useBetterAuthStore>;

/**
 * Accepts only paths inside this app, so a crafted `?redirect=` link
 * can't send users to another site after they sign in.
 */
export function safeRedirect(value: unknown, fallback: string): string {
  const path = Array.isArray(value) ? value[0] : value;
  if (typeof path !== "string") return fallback;
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
    return fallback;
  return path;
}

/** Where to go after signing in: back to the page that asked for it, or the default. */
export function afterSignInPath(
  route: RouteLocationNormalized,
  options: ResolvedOptions
): string {
  return safeRedirect(route.query.redirect, options.routes.afterSignIn);
}

export function installRouteGuards(
  router: Router,
  auth: AuthStore,
  options: ResolvedOptions
) {
  const { routes } = options;

  router.beforeEach(async to => {
    const needsUser =
      to.meta.requiresAuth === true || (to.meta.roles?.length ?? 0) > 0;
    if (!needsUser) return true;

    await auth.ready();

    // Signed out, or signed up but not finished setting up passkeys and the backup code
    if (!auth.isAuthenticated || !auth.isSetupComplete) {
      return { path: routes.signIn, query: { redirect: to.fullPath } };
    }
    if (to.meta.roles?.length && !auth.hasRole(to.meta.roles)) {
      return { path: routes.noAccess };
    }
    return true;
  });

  // Signed out elsewhere (another tab, session expired): leave protected pages right away
  if (typeof window !== "undefined") {
    watch(
      () => auth.isAuthenticated,
      isAuthenticated => {
        const current = router.currentRoute.value;
        const isProtected =
          current.meta.requiresAuth === true ||
          (current.meta.roles?.length ?? 0) > 0;
        if (!isAuthenticated && isProtected) {
          void router.replace({ path: routes.afterSignOut });
        }
      }
    );
  }
}
