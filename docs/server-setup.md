# Server setup

This extension is the client side. Your users' accounts live on a [Better Auth](https://www.better-auth.com) server that you run. This guide sets one up with everything the extension uses.

- [Which server plugins you need](#which-server-plugins-you-need)
- [The account security plugin](#the-account-security-plugin)
- [Complete example (Express)](#complete-example-express)
- [Sending the emails](#sending-the-emails)
- [Social sign-in](#social-sign-in)
- [Passkeys](#passkeys)
- [Roles](#roles)
- [When the app and server are on different domains](#when-the-app-and-server-are-on-different-domains)
- [Using another framework](#using-another-framework)
- [Hono Kit and Hono Startup](#hono-kit-and-hono-startup)
- [Trying it without a server](#trying-it-without-a-server)

## Which server plugins you need

| Feature in the app                                   | Server setting                                 |
| ---------------------------------------------------- | ---------------------------------------------- |
| Passkey sign-in, passkey and backup key (always on)  | `passkey()` from `@better-auth/passkey`        |
| Email code at sign-up                                | `emailOTP()` plugin                            |
| Change email address (passkey, then a code)          | `emailOTP({ changeEmail: { enabled: true } })` |
| Lost passkeys (support tools), deletion, setup rules | `accountSecurity()` (see below)                |
| Passkey checks before sensitive changes              | `session: { freshAge: 10 * 60 }`               |
| Social sign-up                                       | `socialProviders: { google: {...} }`           |
| Delete account                                       | `user: { deleteUser: { enabled: true } }`      |
| `getToken()`                                         | `jwt()` plugin                                 |
| `hasRole()`, `meta.roles`, the support team          | `admin()` plugin                               |

Magic links aren't used: remove the `magicLink()` plugin if you had it.

## The account security plugin

Better Auth has the pieces (passkeys, email codes, sessions) but not the rules that make an account passkey-only. Those live in a small Better Auth plugin, [`playground/server/account-security.ts`](../playground/server/account-security.ts). Copy it into your server; it uses only Better Auth's plugin API, so it works with any database adapter and on Node, Bun, Deno and Cloudflare Workers.

It leans on Better Auth's own features where they exist: reset codes are the `emailOTP` plugin's codes, the support team lists locked accounts with the `admin` plugin's `listUsers` and deletes them with its `removeUser`, and a `databaseHooks.user.delete` hook ends the subscription on every deletion.

What it adds:

- **Account states** on the user (`accountStatus`): `pending` until the passkey and backup key exist; then `active`; `locked` once support has removed the passkeys.
- **Setup-only sessions.** A `pending` or `locked` account can only finish setting up. Your own API should also check `user.accountStatus === "active"`.
- **Email codes for new accounts only.** `/sign-in/email-otp` works for a new email (or a sign-up that has no passkey yet), and for a locked account that support approved. Other accounts get a "you already have an account" email instead of a code, so nothing on screen reveals that the account exists.
- **Two passkeys, always.** Deleting a passkey that would leave fewer than two fails with `PASSKEY_MINIMUM`.
- **Two endpoints for the support team** (reviewer role, `admin` by default):
  - `POST /account-security/admin/lock` `{ email }` removes every passkey and signs the account out everywhere, right away.
  - `POST /account-security/admin/send-reset-code` `{ email }`, allowed `waitBeforeResetDays` (default 7) after locking, lets the account sign in with an emailed code for `resetWindowDays` (default 7) and sends the first code through `sendResetCode`.
  - Deleting a locked account with the admin plugin's `POST /admin/remove-user` is allowed `waitBeforeDeleteDays` (default 60) after locking.
- **Deletion** on a date the user picks (up to `maxScheduledDeletionDays`, default 365), or after `inactivity.deleteAfterDays` without signing in (default 730, i.e. 2 years; `false` turns it off). Accounts with an active subscription are never deleted for inactivity.
- **Social providers create accounts but never sign in to existing ones**, so they can't be used to get around passkeys.

```ts
import { accountSecurity, runAccountMaintenance } from "./account-security";

const security = {
  sendEmail,
  // Support approved a reset: send Better Auth's own emailed sign-in code
  sendResetCode: email =>
    auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } }),
  // Your billing system. Called before any deletion, and when the user schedules one.
  cancelSubscription: async (user, { at }) => {
    /* e.g. cancel in RevenueCat or Stripe, now or at `at` */
  },
  hasActiveSubscription: async user => false
  // waitBeforeResetDays: 7, waitBeforeDeleteDays: 60, resetWindowDays: 7,
  // inactivity: { deleteAfterDays: 730, warningDays: 30 }
};

export const auth = betterAuth({
  // ...
  plugins: [/* ... */ accountSecurity(security)]
});

// Better Auth has no scheduler. Run this every 15 minutes or so:
// a cron job, a Cloudflare Cron Trigger, or setInterval on a single server.
await runAccountMaintenance(auth, security);
```

The maintenance job deletes unfinished sign-ups after an hour, warns and then deletes inactive accounts, and deletes accounts whose deletion date has passed. Locked accounts are never deleted automatically: support decides.

Older accounts with no passkey: mark them `locked` with `resetAllowedAt` and `deleteAllowedAt` set to now, so support can send them a reset code without waiting.

## Complete example (Express)

Install:

```bash
npm install better-auth @better-auth/passkey better-sqlite3 express cors
```

Create `auth.ts`:

```ts
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { admin, emailOTP, jwt } from "better-auth/plugins";
import Database from "better-sqlite3";

import { accountSecurity } from "./account-security";
import { sendEmail } from "./send-email";

// Your Quasar app's address
const APP_URL = process.env.APP_URL ?? "http://localhost:9000";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:8787",
  secret: process.env.BETTER_AUTH_SECRET, // generate one with: npx auth secret
  database: new Database("auth.db"),
  trustedOrigins: [APP_URL],

  user: {
    deleteUser: { enabled: true }
  },
  // A passkey check right before a sensitive change counts as fresh for 10 minutes
  session: { freshAge: 10 * 60 },

  plugins: [
    // Codes only confirm an email: at sign-up, and a new address when changing email
    emailOTP({
      changeEmail: { enabled: true },
      async sendVerificationOTP({ email, otp, type }, ctx) {
        const found = await ctx?.context.internalAdapter.findUserByEmail(email);
        const user = found?.user;
        if (type !== "sign-in" || !user || user.accountStatus === "pending") {
          await sendEmail({
            to: email,
            subject: `Your code is ${otp}`,
            text: `Your code is ${otp}. It expires in 5 minutes. If you didn't ask for it, you can ignore this email.`
          });
        } else if (
          user.accountStatus === "locked" &&
          user.resetApprovedUntil > new Date()
        ) {
          // Support approved a reset. The #fragment never reaches any server.
          await sendEmail({
            to: email,
            subject: "Your Account Security Reset code",
            text: `Set up new passkeys: ${APP_URL}/sign-in?step=reset&email=${encodeURIComponent(email)}#code=${otp}\n\nOr enter this code: ${otp}`
          });
        } else {
          // Don't reveal the account on screen: explain in the email instead
          await sendEmail({
            to: email,
            subject: "You already have an account",
            text: "Someone tried to create an account with this email. Sign in with your passkey, or choose Lost your passkeys?"
          });
        }
      }
    }),

    passkey({
      rpID: new URL(APP_URL).hostname, // e.g. "example.com"
      rpName: "My App",
      origin: APP_URL
    }),

    jwt(), // for getToken()
    admin(), // for roles and the support team
    accountSecurity({
      sendEmail,
      sendResetCode: email =>
        auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } })
    })
  ]
});
```

Create the database tables:

```bash
npx auth migrate
```

Create `server.ts`:

```ts
import cors from "cors";
import express from "express";
import { toNodeHandler } from "better-auth/node";

import { auth } from "./auth";

const app = express();

app.use(
  cors({
    origin: process.env.APP_URL ?? "http://localhost:9000",
    credentials: true // lets the browser send the session cookie
  })
);

// Better Auth reads the raw request, so mount it before express.json()
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());
// ...your own API routes

app.listen(8787, () => console.log("Auth server on http://localhost:8787"));
```

Then point the app at it in `src/boot/better-auth.ts`:

```ts
export default defineBetterAuth({
  baseURL: "http://localhost:8787"
});
```

## Sending the emails

The plugins call your function with the address and the text. Any email service works. Two examples:

**With [Resend](https://resend.com):**

```ts
// send-email.ts
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
}) {
  await resend.emails.send({ from: "My App <login@example.com>", ...message });
}
```

**With SMTP ([Nodemailer](https://nodemailer.com)):**

```ts
// send-email.ts
import nodemailer from "nodemailer";

const transport = nodemailer.createTransport(process.env.SMTP_URL);

export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
}) {
  await transport.sendMail({ from: "My App <login@example.com>", ...message });
}
```

**While developing**, just print them:

```ts
export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
}) {
  console.log(`\nTo: ${message.to}\n${message.subject}\n${message.text}\n`);
}
```

> Email codes have 6 digits by default. If you change `otpLength` on the server, set the same `passcodeLength` in the app.

## Social sign-in

**1. Add the provider on the server.** Each provider gives you a client ID and secret in its developer console.

```ts
export const auth = betterAuth({
  // ...
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!
    },
    microsoft: {
      clientId: process.env.MICROSOFT_CLIENT_ID!,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET!
    },
    apple: {
      clientId: process.env.APPLE_CLIENT_ID!,
      clientSecret: process.env.APPLE_CLIENT_SECRET!
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!
    }
  },
  // Apple sends users back with a form post from its own site
  trustedOrigins: [APP_URL, "https://appleid.apple.com"]
});
```

**2. Register the callback URL** with each provider:

```
https://your-auth-server.com/api/auth/callback/google
https://your-auth-server.com/api/auth/callback/microsoft
https://your-auth-server.com/api/auth/callback/apple
https://your-auth-server.com/api/auth/callback/github
```

**3. Show the buttons** in `src/boot/better-auth.ts`:

```ts
export default defineBetterAuth({
  baseURL: "https://your-auth-server.com",
  signInMethods: {
    socialProviders: ["google", "microsoft", "apple", "github"]
  }
});
```

The buttons appear on the create-account screen only, in the order you list them: a provider confirms the email, then the user sets up their passkeys like everyone else. The sign-in screen offers only passkeys, and the account security plugin refuses provider sign-in to existing accounts. Google, Microsoft, Apple, GitHub and Facebook show their logos. Any other provider Better Auth supports shows by name, for example `"discord"` becomes "Continue with Discord".

Each provider's setup steps are in the [Better Auth docs](https://www.better-auth.com/docs/authentication/google).

## Passkeys

Passkeys are tied to a domain, called the relying party ID (`rpID`).

| Your app runs at          | `rpID`        | `origin`                  |
| ------------------------- | ------------- | ------------------------- |
| `http://localhost:9000`   | `localhost`   | `http://localhost:9000`   |
| `https://app.example.com` | `example.com` | `https://app.example.com` |
| `https://example.com`     | `example.com` | `https://example.com`     |

Using the parent domain (`example.com`) as `rpID` means passkeys keep working if your app moves between subdomains.

Passkeys need HTTPS everywhere except `localhost`.

## Roles

`hasRole()` and `meta: { roles: [...] }` read `user.role`. Better Auth's `admin()` plugin adds that field and stores roles as text, like `"admin"` or `"admin,editor"`.

Make someone an admin from your server code:

```ts
await auth.api.setRole({
  body: { userId: "the-user-id", role: "admin" },
  headers // the request headers of an admin making the change
});
```

If your roles live somewhere else, tell the app how to read them with the [`getRoles` option](options.md#getroles).

## When the app and server are on different domains

For example, the app at `https://app.example.com` and the server at `https://api.example.com`:

1. Add the app to `trustedOrigins` on the server.
2. Allow the app in your CORS settings **with credentials** (see the Express example above).
3. If your app sets a Content Security Policy, add the server to `connect-src`:

   ```html
   <meta
     http-equiv="Content-Security-Policy"
     content="default-src 'self'; connect-src 'self' https://api.example.com"
   />
   ```

4. Subdomains of the same site, like `app.example.com` and `api.example.com`, work out of the box. Completely different sites, like `myapp.com` and `myapi.net`, need cross-site cookies. See Better Auth's [cookie options](https://www.better-auth.com/docs/concepts/cookies) and set `advanced.defaultCookieAttributes` to `{ sameSite: "none", secure: true }`.

The simplest setup is serving both from one domain, with the auth server mounted at `/api/auth`. Then you can leave `baseURL` out of the app settings entirely.

## Using another framework

Better Auth runs on Hono, Fastify, Next.js, Nuxt, Elysia and more. The `auth.ts` file above stays the same. Only the few lines that mount it change. See [Better Auth integrations](https://www.better-auth.com/docs/integrations/hono).

## Hono Kit and Hono Startup

[Hono Kit](https://github.com/codingfriend1/hono-kit) and [Hono Startup](https://github.com/codingfriend1/hono-startup) send every error as [Problem Details](https://www.rfc-editor.org/rfc/rfc9457), including Better Auth's, with kebab-case codes like `invalid-otp`. The extension understands that shape with no setup. Codes are matched to the same messages as plain Better Auth, `rate-limited` counts as `TOO_MANY_REQUESTS`, and a 422 validation problem becomes `VALIDATION_ERROR`.

Hono Startup mounts Better Auth at `/auth`, so set `basePath` to match:

```ts
export default defineBetterAuth({
  baseURL: "https://api.example.com",
  basePath: "/auth",
  // Optional: show the server's `detail` text instead of the extension's messages
  errorMessages: "server"
});
```

With `errorMessages: "server"`, a validation problem shows the message of its first field error.

## Trying it without a server

This repository includes a ready-made test server with an in-memory database that prints emails to the terminal. See [Contributing](contributing.md#running-the-playground).
