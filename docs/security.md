# Security

Better Auth does the heavy lifting on the server: hashing, sessions, rate limits, CSRF and origin checks. This page lists what the extension adds on the client, and what you're responsible for.

## What the extension does

**Passkeys only.** Accounts sign in with a passkey and nothing else: no passcodes, no magic links, no social sign-in to existing accounts. Every account keeps two passkeys (one ideally a FIDO security key), so losing one device never locks anyone out.

**Doesn't reveal who has an account.** The sign-in screen has no email field. Creating an account looks exactly the same whether the email has an account or not; the difference is only ever inside the email. Error messages never say "no account found".

**Recovery goes through a person, slowly on purpose.** There's no self-service recovery that someone with access to the email inbox could abuse. A user who lost both passkeys writes to support. Support can remove the passkeys at once (for a stolen key), but a reset code can only be sent after a waiting period (7 days by default), and the account emailed when its passkeys are removed, so the real owner has days to notice. Deleting a locked account waits longer (60 days by default).

**Reset codes are Better Auth's own.** The reset code is the `emailOTP` plugin's code: stored hashed, short-lived, and limited in tries. It only works for a locked account that support approved, during the approval window.

**Passkey checks before sensitive changes.** Changing the email (which is also where reset codes go) and deleting the account both ask for a passkey first, so a stolen session cookie alone can't do them. A new email address must also be confirmed with a code.

**Blocks redirects to other sites.** After sign-in, `?redirect=` only accepts paths inside your app. Links like `/sign-in?redirect=https://evil.example` or `?redirect=//evil.example` go to `routes.afterSignIn` instead.

**Never shows raw server errors.** Messages are mapped from error codes to plain text, so internal details don't reach users. Unknown errors show a general message and log the details to the console in development only.

**Stops double submits.** While an action runs, its buttons ignore further clicks and only that button shows a spinner.

**Limits code resends.** "Resend code" waits 30 seconds between sends. Your server's rate limit still applies on top.

**Keeps sessions separate in SSR.** Each request gets its own store and client, and only the cookie is forwarded to the auth server.

**Leaves protected pages on sign-out.** Signing out in another tab, or a session expiring, moves the user off protected pages immediately.

**Keeps tokens short-lived.** `getToken()` caches the JWT in memory only (never in storage) and drops it on sign-out or user change.

## What you're responsible for

- **HTTPS** in production, for both the app and the auth server.
- **`trustedOrigins`** on the server: list only your real app addresses.
- **CORS** that allows only your app's origin, with credentials.
- **A strong `BETTER_AUTH_SECRET`**, at least 32 characters (`npx auth secret` makes one).
- **The account security plugin** on your server (see [Server setup](server-setup.md#the-account-security-plugin)). Without it, Better Auth's own passcode sign-in endpoint stays open even though the app no longer shows it.
- **Checking support requests carefully.** Confirm the person against what you know about the customer before sending a reset code. Removing passkeys early is safe; sending a code is the step that grants access.
- **Email deliverability**: reset emails are only as safe as the inbox. Use a reputable email service with SPF and DKIM set up.
- **Rate limits**: Better Auth has them on by default in production. Keep them on.
- **Route guards are for user experience, not data protection.** Always check the session or token on your API before returning private data, and that `user.accountStatus` is `"active"`.

## Reporting a problem

If you find a security issue in this extension, please don't open a public issue. Email the maintainer listed in `package.json` instead.
