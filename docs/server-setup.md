# Server setup

This extension is the client side. Your users' accounts live on a [Better Auth](https://www.better-auth.com) server that you run. This guide sets one up with everything the extension uses.

- [Which server plugins you need](#which-server-plugins-you-need)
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

| Feature in the app                                   | Server setting                                                                                                 |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Emailed passcodes (always on)                        | `emailOTP()` plugin                                                                                            |
| Change email address                                 | `emailOTP({ changeEmail: { enabled: true } })`                                                                 |
| Magic links                                          | `magicLink()` plugin                                                                                           |
| Passkeys                                             | `passkey()` from `@better-auth/passkey`                                                                        |
| Social sign-in                                       | `socialProviders: { google: {...} }`                                                                           |
| Delete account                                       | `user: { deleteUser: { enabled: true } }`, optionally with `sendDeleteAccountVerification` to confirm by email |
| `getToken()`                                         | `jwt()` plugin                                                                                                 |
| `hasRole()` and `meta.roles`                         | `admin()` plugin, or your own `role` field                                                                     |
| "Allow one-time passcodes sent to your email" switch | `emailSignInSwitch()` (see below) and `admin()`                                                                |

## The email passcode switch

The account page has a switch, **Allow one-time passcodes sent to your email**, on by default. Users who turn it off sign in with a passkey only: someone who gets into their email can't use it to sign in. If they lose their passkeys, your support team turns it back on.

Most of it is plain Better Auth: the setting is a user field, `emailSignInEnabled`, changed with Better Auth's own `updateUser`, and support turns it back on with the admin plugin's `POST /admin/update-user` `{ userId, data: { emailSignInEnabled: true } }` (the store's `enableEmailSignInFor(email)` does this). The rules live in a small plugin, [`playground/server/email-sign-in-switch.ts`](../playground/server/email-sign-in-switch.ts). Copy it into your server. It:

- adds the `emailSignInEnabled` field (default `true`)
- lets users turn it off only with a passkey and a recent sign-in
- stops emailed passcodes and sign-in links from signing in while it's off, including ones sent earlier
- keeps the last passkey while it's off

Your email functions send a short note instead of the code or link while it's off, so nothing on screen reveals the setting:

```ts
import {
  emailSignInOff,
  emailSignInOffEmail,
  emailSignInSwitch
} from "./email-sign-in-switch";

(emailOTP({
  async sendVerificationOTP({ email, otp, type }, ctx) {
    if (type === "sign-in" && (await emailSignInOff(ctx, email)))
      return sendEmail({ to: email, ...emailSignInOffEmail });
    await sendEmail({ to: email, subject: `Your code is ${otp}`, text: `...` });
  }
}),
  magicLink({
    async sendMagicLink({ email, url }, ctx) {
      if (await emailSignInOff(ctx, email))
        return sendEmail({ to: email, ...emailSignInOffEmail });
      await sendEmail({ to: email, subject: "Your sign-in link", text: url });
    }
  }),
  admin(),
  emailSignInSwitch());
```

Write the "turned off" email so it tells people how to reach your support team. The sign-in screens stay the same either way, so they never reveal the setting.

## Complete example (Express)

Install:

```bash
npm install better-auth @better-auth/passkey better-sqlite3 express cors
```

Create `auth.ts`:

```ts
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { admin, emailOTP, jwt, magicLink } from "better-auth/plugins";
import Database from "better-sqlite3";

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

  plugins: [
    emailOTP({
      changeEmail: { enabled: true },
      async sendVerificationOTP({ email, otp }) {
        await sendEmail({
          to: email,
          subject: `Your passcode is ${otp}`,
          text: `Your passcode is ${otp}. It expires in 5 minutes. If you didn't ask for it, you can ignore this email.`
        });
      }
    }),

    magicLink({
      async sendMagicLink({ email, url }) {
        await sendEmail({
          to: email,
          subject: "Your sign-in link",
          text: `Open this link to sign in: ${url}\n\nIf you didn't ask for it, you can ignore this email.`
        });
      }
    }),

    passkey({
      rpID: new URL(APP_URL).hostname, // e.g. "example.com"
      rpName: "My App",
      origin: APP_URL
    }),

    jwt(), // for getToken()
    admin() // for roles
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

The plugins call your function with the address and the code or link. Any email service works. Two examples:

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

> The passcode has 6 digits by default. If you change `otpLength` on the server, set the same `passcodeLength` in the app.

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

The buttons appear on the sign-in screen, in the order you list them. Google, Microsoft, Apple, GitHub and Facebook show their logos. Any other provider Better Auth supports shows by name, for example `"discord"` becomes "Continue with Discord".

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

## Bot checks (captcha)

Better Auth's [`captcha()` plugin](https://www.better-auth.com/docs/plugins/captcha) refuses requests without a valid token. Protect the requests that send email, since those cost you money and can be used to flood someone's inbox:

```ts
import { captcha } from "better-auth/plugins/captcha";

plugins: [
  captcha({
    provider: "cloudflare-turnstile",
    secretKey: process.env.TURNSTILE_SECRET_KEY!,
    endpoints: ["/email-otp/send-verification-otp", "/sign-in/magic-link"]
  })
];
```

Then set the [`captcha` option](options.md#captcha) in the app with the same provider and its public site key. The app's default `endpoints` match the list above; if you protect more, copy your list to the app.

- **Different domains:** allow the `x-captcha-response` header in CORS (`Access-Control-Allow-Headers`), or the browser drops the request.
- **Content Security Policy:** allow the provider's script and frame.

  | Provider               | `script-src` and `frame-src`                                          |
  | ---------------------- | --------------------------------------------------------------------- |
  | `cloudflare-turnstile` | `https://challenges.cloudflare.com`                                   |
  | `google-recaptcha`     | `https://www.google.com https://www.gstatic.com`                      |
  | `hcaptcha`             | `https://hcaptcha.com https://*.hcaptcha.com` (also in `connect-src`) |

- **Testing:** Cloudflare's test keys always pass: site key `1x00000000000000000000AA`, secret key `1x0000000000000000000000000000000AA`.

## Using another framework

Better Auth runs on Hono, Fastify, Next.js, Nuxt, Elysia and more. The `auth.ts` file above stays the same. Only the few lines that mount it change. See [Better Auth integrations](https://www.better-auth.com/docs/integrations/hono).

## Hono Kit and Hono Startup

[Hono Kit](https://github.com/codingfriend1/hono-kit) and [Hono Startup](https://github.com/codingfriend1/hono-startup) send every error as [Problem Details](https://www.rfc-editor.org/rfc/rfc9457), including Better Auth's, with kebab-case codes like `invalid-otp`. The extension understands that shape with no setup. Codes are matched to the same messages as plain Better Auth, `rate-limited` counts as `TOO_MANY_REQUESTS`, and a 422 validation problem becomes `VALIDATION_ERROR`.

Hono Startup mounts Better Auth at `/api/auth`, the extension's default, and already has the email passcode switch. Its own codes (`admin-passkey-required`, `email-sign-in-disabled`, `last-passkey`) have messages too. In production it requires Cloudflare Turnstile on the requests that send email, with the same endpoints as the extension's default, and it asks for a passkey sign-in from the last 15 minutes before admin changes. So a Hono Startup app needs only:

```ts
export default defineBetterAuth({
  // Leave out baseURL when the app is served by the same Worker
  baseURL: "https://api.example.com",
  captcha: {
    provider: "cloudflare-turnstile",
    siteKey: import.meta.env.TURNSTILE_SITE_KEY // unset in development
  },
  reauthenticate: "passkey",
  // Hono Startup writes its error details for people
  errorMessages: "server"
});
```

With `errorMessages: "server"`, a validation problem shows the message of its first field error.

## Trying it without a server

This repository includes a ready-made test server with an in-memory database that prints emails to the terminal. See [Contributing](contributing.md#running-the-playground).
