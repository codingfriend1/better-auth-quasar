# Better Auth for Quasar

Ready-made sign-in and account pages for [Quasar](https://quasar.dev) apps, powered by [Better Auth](https://www.better-auth.com).

Drop `<BetterAuthLogin />` on a page and your users can sign in with an emailed passcode, a passkey, a magic link, or Google, Microsoft, Apple and GitHub. Drop `<BetterAuthAccount />` on another page and they can change their email, manage passkeys, download their data, sign out, or delete their account.

Everything is also available from a Pinia store, so you can build your own screens when you want to.

![Sign-in, passcode, passkey setup and account screens](https://raw.githubusercontent.com/codingfriend1/better-auth-quasar/main/docs/images/screens.png)

## Features

- **Passwordless by default.** Users type their email and get a one-time passcode. New accounts are created the same way.
- **Passkeys.** Face ID, Touch ID, Windows Hello and security keys. Offered right after the first sign-in.
- **Magic links.** "Email me a sign-in link instead" for people who'd rather click than type.
- **Social sign-in.** Google, Microsoft, Apple and GitHub with their logos, as full buttons or a compact row of logos, plus any other provider Better Auth supports.
- **Passkey-only accounts, if users want.** An "Allow one-time passcodes sent to your email" switch on the account page. Turned off, the account signs in with a passkey only, and a user who loses their passkeys emails your support team, who can turn passcodes back on.
- **Account page.** Change email, add, rename and remove passkeys, the email passcode switch, download data, sign out, delete account.
- **Pinia store.** `user`, `isAuthenticated`, `hasRole()` and one plain-named action for every step.
- **Bot checks.** Cloudflare Turnstile, reCAPTCHA or hCaptcha before any email is sent, matching Better Auth's `captcha()` plugin. Invisible unless the provider needs a click.
- **Sudo mode.** Changes that need a recent sign-in can ask for the passkey and carry on.
- **Admin store.** `useBetterAuthAdmin()` lists, bans, unbans and updates users through Better Auth's admin plugin.
- **Route guards.** Protect pages with `meta: { requiresAuth: true }` or `meta: { roles: ["admin"] }`.
- **JWTs.** `getToken()` gives you a token for calling your own APIs.
- **Looks at home.** Uses your Quasar brand colors and dark mode. One `ui` option switches between Quasar's field styles, rounded or square corners, and a dense size. Every word can be changed or translated.
- **Customizable at every level.** Slots for your logo, terms and account sections, or build your own layout from the separate screens with `useSignInFlow()`.
- **Tested.** Unit tests and browser tests for every flow, including passkeys, run on every change.
- **Works with your server's errors.** Reads Better Auth's errors and [Problem Details](https://www.rfc-editor.org/rfc/rfc9457) (as sent by Hono Kit and Hono Startup). Show the extension's plain-language messages or your server's own with `errorMessages`.
- **SPA and SSR.**
- **Careful about security.** Never reveals which emails have accounts, blocks redirects to other sites, and asks for a fresh sign-in before sensitive changes.

## Quick start

**1. Install the extension** in your Quasar app (Quasar CLI with Vite, `@quasar/app-vite` 2 or 3):

```bash
quasar ext add better-auth-quasar
```

It creates `src/boot/better-auth.ts` (or `.js` in a JavaScript app). Set `baseURL` there to your Better Auth server's address.

**2. Add a sign-in page.** Create `src/pages/SignInPage.vue`:

```vue
<template>
  <q-page class="flex flex-center q-pa-lg">
    <BetterAuthLogin />
  </q-page>
</template>
```

**3. Add an account page.** Create `src/pages/AccountPage.vue`:

```vue
<template>
  <q-page padding>
    <BetterAuthAccount />
  </q-page>
</template>
```

**4. Add the routes** in `src/router/routes.ts`:

```ts
const routes = [
  {
    path: "/sign-in",
    component: () => import("pages/SignInPage.vue")
  },
  {
    path: "/account",
    component: () => import("pages/AccountPage.vue"),
    meta: { requiresAuth: true }
  }
];
```

Using file-based routing instead? Add `definePage({ meta: { requiresAuth: true } })` to protected pages. See [File-based routing](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/route-guards.md#file-based-routing).

**5. Set up your Better Auth server.** See [Server setup](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/server-setup.md) for a complete, copy-paste example.

That's it. Visit any page with `requiresAuth` and you'll be sent to sign in first, then brought back.

## Documentation

| Guide                                                                                                    | What's inside                                                   |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| [Getting started](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/getting-started.md) | Install, first pages, and trying it locally                     |
| [Server setup](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/server-setup.md)       | The Better Auth server: plugins, emails, CORS, social providers |
| [Options](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/options.md)                 | Every setting in `src/boot/better-auth.ts`                      |
| [Components](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/components.md)           | `<BetterAuthLogin>` and `<BetterAuthAccount>`                   |
| [Store](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/store.md)                     | `useBetterAuthStore()`: state, actions and errors               |
| [Protecting pages](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/route-guards.md)   | `requiresAuth`, `roles`, and custom guards                      |
| [Customizing](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/customizing.md)         | The `ui` option, slots, colors, text and translations           |
| [Building blocks](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/building-blocks.md) | Your own layout from the separate screens and sections          |
| [JWTs](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/jwt.md)                        | Calling your own APIs with a token                              |
| [SSR](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/ssr.md)                         | Server-side rendering                                           |
| [Security](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/security.md)               | What's protected and how                                        |
| [Troubleshooting](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/troubleshooting.md) | Common problems and fixes                                       |
| [Contributing](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/contributing.md)       | Working on the extension itself, and running the tests          |
| [Releasing](https://github.com/codingfriend1/better-auth-quasar/blob/main/docs/releasing.md)             | The checklist for publishing a new version                      |

## Requirements

- Quasar 2 with Quasar CLI with Vite (`@quasar/app-vite` 2 or 3)
- Vue 3.5, Pinia 3 or 4, Vue Router 4 or 5
- A Better Auth server, version 1.7 or newer

## License

[MIT](LICENSE) © Jon Paul Miles

## Disclaimer

This software is provided "as is", without warranty of any kind, express or implied. You are responsible for reviewing, testing and securing your own authentication setup, including your Better Auth server, before using it in production. See the [license](LICENSE) for the full terms.
