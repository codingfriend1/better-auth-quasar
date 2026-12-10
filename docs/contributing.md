# Contributing

Thanks for helping improve the extension. This page covers working on its code.

- [Project layout](#project-layout)
- [Setup](#setup)
- [Running the playground](#running-the-playground)
- [Checks](#checks)
- [Tests](#tests)
- [Publishing](#publishing)

## Project layout

```
ae/                         the extension (published to npm)
  src/
    index.ts                runs on every dev/build: loads the boot files, sets up Vite
    install.ts              runs on `quasar ext add`: creates src/boot/better-auth.ts (.js in JS apps)
    uninstall.ts
                            (these three are compiled to ae/dist/ as JavaScript: `pnpm --filter quasar-app-extension-better-auth-quasar build`)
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
      components/           BetterAuthLogin, BetterAuthAccount, and the screens and sections they're built from
playground/                 a Quasar app for trying the extension
  server/index.ts           a Better Auth test server (in memory, emails printed)
  src/pages/index/examples.vue  the customizing examples from the docs
tests/
  unit/                     Vitest: options, errors, redirects, messages
  e2e/                      Playwright: every flow in a real browser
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
# 1. The test auth server. Email codes and reset codes are printed here.
pnpm run server

# 2. The playground app
pnpm dev
```

Open http://localhost:9000. Edits to `ae/src/runtime` reload in the browser.

The test server keeps everything in memory, so restarting it clears all accounts. To try social sign-in, set real credentials before starting it, for example:

```bash
GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... pnpm run server
```

To try role-protected pages and the recovery review page, make every current user an admin (or one user with `?email=`):

```bash
curl -X POST http://localhost:8787/dev/make-admin
```

Recovery requests can be reviewed after 7 days. To try the review page right away, start the server with `REVIEW_DELAY_DAYS=0`, or call `POST /dev/reviewable` to make every open request reviewable now.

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
pnpm test             # unit and browser tests
```

GitHub Actions runs all of them on every push and pull request (`.github/workflows/ci.yml`).

## Tests

```bash
pnpm test:unit   # fast, no browser
pnpm test:e2e    # starts the test server and the playground, then runs every flow in Chromium
```

The first time, install the test browser with `pnpm exec playwright install chromium`, or point at a Chrome you already have:

```bash
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" pnpm test:e2e
```

If the server and playground are already running (`pnpm run server`, `pnpm dev`), the tests use them instead of starting their own.

The browser tests read emailed codes from the test server (`GET /dev/last-email?to=`), and use virtual passkey devices (one for the passkey, one for the backup key), so no real email or fingerprint is needed. Each test uses its own email address, so they can run in parallel.

## Publishing

Follow the [release checklist](releasing.md).
