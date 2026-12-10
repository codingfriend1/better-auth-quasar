# Getting started

This guide takes you from a plain Quasar app to working sign-in and account pages.

- [What you need](#what-you-need)
- [1. Install the extension](#1-install-the-extension)
- [2. Check the settings file](#2-check-the-settings-file)
- [3. Add the pages](#3-add-the-pages)
- [4. Protect pages](#4-protect-pages)
- [5. Show who's signed in](#5-show-whos-signed-in)
- [6. Run it](#6-run-it)
- [Next steps](#next-steps)

## What you need

- A Quasar app made with Quasar CLI and Vite (`@quasar/app-vite` 3.5 or newer).
- A Better Auth server. If you don't have one yet, [Server setup](server-setup.md) has a complete example you can copy.

## 1. Install the extension

In your Quasar app folder:

```bash
quasar ext add better-auth-quasar
```

Works with Quasar CLI with Vite (`@quasar/app-vite` 2 or 3). The extension:

- creates `src/boot/better-auth.ts` for your settings (`.js` in a JavaScript app), pointing at `http://localhost:3000` until you change it,
- loads that file automatically (you don't need to add it to `quasar.config`),
- adds Pinia and `src/stores/index.ts` (or `.js`) if your app doesn't have them yet,
- makes `<BetterAuthLogin>` and `<BetterAuthAccount>` available in every page.

## 2. Check the settings file

Open `src/boot/better-auth.ts` (or `src/boot/better-auth.js` in a JavaScript app). The setup prints which file it created. It looks the same in both:

```ts
import { defineBetterAuth } from "quasar-app-extension-better-auth-quasar";

export default defineBetterAuth({
  // Where your Better Auth server runs
  baseURL: "http://localhost:3000",

  routes: {
    signIn: "/sign-in",
    account: "/account",
    afterSignIn: "/"
  }
});
```

To use a different server in production, read it from an environment variable:

```ts
export default defineBetterAuth({
  baseURL: process.env.AUTH_URL
});
```

```ts
// quasar.config.ts
export default defineConfig(() => ({
  build: {
    env: {
      AUTH_URL: process.env.AUTH_URL ?? "http://localhost:3000"
    }
  }
}));
```

Every setting is described in [Options](options.md).

## 3. Add the pages

**Sign-in page.** `src/pages/SignInPage.vue`:

```vue
<template>
  <q-page class="flex flex-center q-pa-lg">
    <BetterAuthLogin />
  </q-page>
</template>
```

**Sign-up page (optional).** The sign-in page already has a "Sign up" link, but you can also give account creation its own address. `src/pages/SignUpPage.vue`:

```vue
<template>
  <q-page class="flex flex-center q-pa-lg">
    <BetterAuthLogin view="sign-up" />
  </q-page>
</template>
```

**Account page.** `src/pages/AccountPage.vue`:

```vue
<template>
  <q-page padding>
    <BetterAuthAccount />
  </q-page>
</template>
```

Then add them to `src/router/routes.ts`:

```ts
import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    component: () => import("layouts/MainLayout.vue"),
    children: [
      { path: "", component: () => import("pages/IndexPage.vue") },
      {
        path: "account",
        component: () => import("pages/AccountPage.vue"),
        meta: { requiresAuth: true }
      }
    ]
  },
  { path: "/sign-in", component: () => import("pages/SignInPage.vue") },
  { path: "/sign-up", component: () => import("pages/SignUpPage.vue") }
];

export default routes;
```

> The sign-in pages are outside `MainLayout` here so they show on a clean screen. Put them inside it if you prefer to keep your header and menu.

> Using file-based routing (a `src/pages` folder and no routes file)? Name the pages `sign-in.vue` and `account.vue`, and protect pages with `definePage({ meta: { requiresAuth: true } })`. See [File-based routing](route-guards.md#file-based-routing), including the ESLint setting it needs.

## 4. Protect pages

Add `meta: { requiresAuth: true }` to any route that needs a signed-in user. Child routes are protected too.

```ts
{
  path: "/dashboard",
  component: () => import("pages/DashboardPage.vue"),
  meta: { requiresAuth: true }
}
```

Pages for certain roles only:

```ts
{
  path: "/admin",
  component: () => import("pages/AdminPage.vue"),
  meta: { roles: ["admin"] }
}
```

More in [Protecting pages](route-guards.md).

## 5. Show who's signed in

Use the store anywhere, for example in your layout's header:

```vue
<template>
  <q-toolbar>
    <q-toolbar-title>My App</q-toolbar-title>

    <q-btn
      v-if="auth.isAuthenticated"
      flat
      no-caps
      :label="auth.user?.email"
      to="/account"
    />
    <q-btn v-else flat no-caps label="Sign in" to="/sign-in" />
  </q-toolbar>
</template>

<script setup lang="ts">
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

const auth = useBetterAuthStore();
</script>
```

More in [Store](store.md).

## 6. Run it

Start your Better Auth server, then your app:

```bash
quasar dev
```

Open `/account`. You'll be sent to sign in. Choose Create an account, enter the emailed code, create a passkey and a backup key, write down your backup code, and you'll be brought back to the account page.

## Next steps

- [Server setup](server-setup.md): send real emails and add Google, Microsoft, Apple or GitHub sign-in.
- [Customizing](customizing.md): match your app's look and wording.
- [JWTs](jwt.md): call your own APIs as the signed-in user.
