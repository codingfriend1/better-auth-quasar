# Security

Better Auth does the heavy lifting on the server: hashing, sessions, rate limits, CSRF and origin checks. This page lists what the extension adds on the client, and what you're responsible for.

## What the extension does

**Doesn't reveal who has an account.** Sending a passcode or a magic link looks exactly the same whether the email has an account or not. Error messages never say "no account found".

**Doesn't ask the server about passkeys before sign-in.** "Choose how to sign in" appears only when a passkey was used or created in this browser before. That note lives only in the browser's storage and is cleared when the last passkey is removed. Asking the server instead would let anyone check which emails have passkeys.

**Optional passkey-only accounts.** Users can turn off "Allow one-time passcodes sent to your email". Then someone who gets into their email can't sign in with it: the server refuses codes and links (also ones sent before), and sends a note instead of a code, so the screen never shows the setting. Turning it off needs a passkey and a recent sign-in, and the last passkey can't be removed while it's off. Only your support team can turn it back on for someone who lost their passkeys.

**Blocks redirects to other sites.** After sign-in, `?redirect=` only accepts paths inside your app. Links like `/sign-in?redirect=https://evil.example` or `?redirect=//evil.example` go to `routes.afterSignIn` instead.

**Asks for a fresh sign-in before sensitive changes.** Deleting the account and changing the email need a recent sign-in (Better Auth's default is within the last day). Users with an older session are guided to sign in again, then brought back.

**Bot checks on email.** With the [`captcha` option](options.md#captcha), every request that sends a passcode or link carries a fresh, single-use token, so scripts can't use your sign-in form to send email. The provider's script loads only when needed.

**Confirms it's the user before sensitive changes, without losing their work.** With the [`reauthenticate` option](options.md#reauthenticate), a change refused for an old sign-in asks for the passkey and goes ahead, instead of signing the user out.

**Never shows raw server errors.** Messages are mapped from error codes to plain text, so internal details don't reach users. Unknown errors show a general message and log the details to the console in development only.

**Stops double submits.** While an action runs, its buttons ignore further clicks and only that button shows a spinner.

**Limits passcode resends.** "Resend passcode" waits 30 seconds between sends. Your server's rate limit still applies on top.

**Keeps sessions separate in SSR.** Each request gets its own store and client, and only the cookie is forwarded to the auth server.

**Leaves protected pages on sign-out.** Signing out in another tab, or a session expiring, moves the user off protected pages immediately.

**Keeps tokens short-lived.** `getToken()` caches the JWT in memory only (never in storage) and drops it on sign-out or user change.

## What you're responsible for

- **HTTPS** in production, for both the app and the auth server.
- **`trustedOrigins`** on the server: list only your real app addresses.
- **CORS** that allows only your app's origin, with credentials.
- **A strong `BETTER_AUTH_SECRET`**, at least 32 characters (`npx auth secret` makes one).
- **Email deliverability**: passcodes and links are only as safe as the inbox. Use a reputable email service with SPF and DKIM set up.
- **Checking support requests.** Before turning email passcodes back on for someone, confirm it's really the account's owner. That step is what grants access.
- **Rate limits**: Better Auth has them on by default in production. Keep them on.
- **Route guards are for user experience, not data protection.** Always check the session or token on your API before returning private data.

## Reporting a problem

If you find a security issue in this extension, please don't open a public issue. Email the maintainer listed in `package.json` instead.
