# Contributing

Thanks for helping improve the extension. This page covers working on its code.

- [Project layout](#project-layout)
- [Setup](#setup)
- [Running the playground](#running-the-playground)
- [Checks](#checks)
- [Publishing](#publishing)

## Project layout

```
ae/                         the extension (published to npm)
  src/
    index.ts                runs on every dev/build: loads the boot files
    install.ts              runs on `quasar ext add`: creates src/boot/better-auth.ts
    prompts.ts              the questions asked on install
    uninstall.ts
    templates/              files copied into the app on install (boot file, Pinia setup)
    runtime/                code that runs in the app
      index.ts              everything users can import
      define-better-auth.ts the boot function apps export
      options.ts            settings and their defaults
      store.ts              the Pinia store
      client.ts             the Better Auth client and its plugins
      guards.ts             route guards
      errors.ts             turning errors into user messages
      messages.ts           every word users see
      components/           BetterAuthLogin, BetterAuthAccount and their parts
playground/                 a Quasar app for trying the extension
  server/index.ts           a Better Auth test server (in memory, emails printed)
docs/                       these guides
```

## Setup

You need Node 22.12 or newer and pnpm 11 or newer.

```bash
pnpm install
```

## Running the playground

Two terminals:

```bash
# 1. The test auth server. Passcodes and sign-in links are printed here.
pnpm run server

# 2. The playground app
pnpm dev
```

Open http://localhost:9000. Edits to `ae/src/runtime` reload in the browser.

The test server keeps everything in memory, so restarting it clears all accounts. To try social sign-in, set real credentials before starting it, for example:

```bash
GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... pnpm run server
```

To try role-protected pages, make every current user an admin:

```bash
curl -X POST http://localhost:3000/dev/make-admin
```

Other useful commands:

```bash
pnpm run invoke   # re-run the install script in the playground
pnpm run cycle    # uninstall and reinstall the extension in the playground
pnpm dev -m ssr   # try SSR mode
```

## Checks

Run these before opening a pull request:

```bash
pnpm run lint:check   # formatting and lint
pnpm run typecheck    # TypeScript
```

## Publishing

From the `ae` folder only:

```bash
cd ae
pnpm login
pnpm publish
```

The root `README.md` is copied into the package before publishing, so the npm page matches GitHub.
