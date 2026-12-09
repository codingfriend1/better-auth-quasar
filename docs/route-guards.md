# Protecting pages

Add `meta` to your routes and the extension does the rest.

- [Signed-in users only](#signed-in-users-only)
- [Users with a role](#users-with-a-role)
- [Protecting a whole section](#protecting-a-whole-section)
- [What happens on sign-out](#what-happens-on-sign-out)
- [TypeScript](#typescript)
- [Writing your own guard](#writing-your-own-guard)

## Signed-in users only

```ts
{
  path: "/account",
  component: () => import("pages/AccountPage.vue"),
  meta: { requiresAuth: true }
}
```

Signed-out visitors are sent to `routes.signIn` with `?redirect=/account`, and brought back after signing in.

## Users with a role

```ts
{
  path: "/admin",
  component: () => import("pages/AdminPage.vue"),
  meta: { roles: ["admin"] }
}
```

A user needs **at least one** of the listed roles. `roles` implies `requiresAuth`, so signed-out visitors are sent to sign in first. Signed-in users without the role go to `routes.noAccess` (default `/`).

```ts
meta: {
  roles: ["admin", "editor"];
} // admins or editors
```

## Protecting a whole section

Meta on a parent route applies to all of its children:

```ts
{
  path: "/dashboard",
  component: () => import("layouts/DashboardLayout.vue"),
  meta: { requiresAuth: true },
  children: [
    { path: "", component: () => import("pages/DashboardHome.vue") },
    { path: "reports", component: () => import("pages/ReportsPage.vue") },
    {
      path: "billing",
      component: () => import("pages/BillingPage.vue"),
      meta: { roles: ["owner"] }
    }
  ]
}
```

With file-based routing (`filenameBasedRouting` in Quasar), use `definePage` in the page:

```vue
<script setup lang="ts">
definePage({ meta: { requiresAuth: true } });
</script>
```

## What happens on sign-out

If the user signs out in another tab, or their session expires, and they're on a protected page, they're moved to `routes.afterSignOut` right away. No stale data stays on screen.

## TypeScript

The extension adds `requiresAuth` and `roles` to Vue Router's `RouteMeta` type, so they autocomplete and are checked.

## Writing your own guard

Turn off the built-in guards with `routeGuards: false`, then use the store in your own:

```ts
// src/boot/better-auth.ts
export default defineBetterAuth({
  routeGuards: false
});
```

```ts
// src/boot/guards.ts
import { defineBoot } from "#q-app"; // Quasar CLI 2: "#q-app/wrappers"
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

export default defineBoot(({ router }) => {
  const auth = useBetterAuthStore();

  router.beforeEach(async to => {
    if (!to.meta.requiresAuth) return true;

    await auth.ready(); // wait for the first session check
    if (auth.isAuthenticated) return true;

    return { path: "/sign-in", query: { redirect: to.fullPath } };
  });
});
```

Add `"guards"` to `boot` in `quasar.config` after the extension has loaded.
