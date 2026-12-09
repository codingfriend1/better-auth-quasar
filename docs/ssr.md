# SSR

The extension works in Quasar's SSR mode (`quasar dev -m ssr`). The first page a visitor gets is already rendered for them: signed-in users see their content straight away, and protected pages redirect on the server.

## Setup

Set `baseURL` to the full address of your Better Auth server. The server-side render runs in Node, which has no "current site" to fall back on.

```ts
// src/boot/better-auth.ts
export default defineBetterAuth({
  baseURL: process.env.AUTH_URL // e.g. "https://auth.example.com"
});
```

Your app also needs Quasar's Pinia file, `src/stores/index.ts`. The extension creates it on install if it's missing:

```ts
import { defineStore } from "#q-app";
import { createPinia } from "pinia";

export default defineStore(() => createPinia());
```

With it, Quasar gives every request its own store. The extension refuses to start in SSR without it, so one visitor's session can never be shown to another.

## How it works

1. On the server, the extension reads the visitor's session cookie and asks your Better Auth server who they are. **Only the cookie is forwarded**, no other headers.
2. Route guards run with that answer, so protected pages redirect before any HTML is sent.
3. The session is sent to the browser with the page, so the browser doesn't ask again.
4. From then on, the browser keeps it up to date as in SPA mode.

Each request gets its own store and client, so one visitor's session can never leak into another's page.

## Things to know

- The Better Auth server must be reachable from your SSR server, not only from browsers. Inside a private network you can point SSR at an internal address:

  ```ts
  baseURL: import.meta.env.SSR
    ? "http://auth-internal:3000"
    : "https://auth.example.com";
  ```

  Passkeys, magic links and social sign-in always run in the browser, so they use the public address.

- Cookies must be readable by the SSR server, so the app and the auth server should share a domain (for example `app.example.com` and `auth.example.com`).
