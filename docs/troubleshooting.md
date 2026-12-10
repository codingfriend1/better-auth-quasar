# Troubleshooting

- ["We couldn't reach the server"](#we-couldnt-reach-the-server)
- [I sign in, but the app still shows me as signed out](#i-sign-in-but-the-app-still-shows-me-as-signed-out)
- [The passcode email never arrives](#the-passcode-email-never-arrives)
- [Passkeys don't work](#passkeys-dont-work)
- [A social button shows "That sign-in option isn't set up yet"](#a-social-button-shows-that-sign-in-option-isnt-set-up-yet)
- [Changing email or deleting the account says to sign in again](#changing-email-or-deleting-the-account-says-to-sign-in-again)
- ["The store was used before the extension was set up"](#the-store-was-used-before-the-extension-was-set-up)
- [The playground says "localhost refused to connect"](#the-playground-says-localhost-refused-to-connect)

## "We couldn't reach the server"

The browser couldn't talk to your Better Auth server. Open the browser's developer tools, Network tab, and look at the failed request:

- **Blocked by CORS**: allow your app's origin with credentials on the server. See [different domains](server-setup.md#when-the-app-and-server-are-on-different-domains).
- **Blocked by Content Security Policy**: add the server to `connect-src` in your `index.html`.
- **Connection refused**: the server isn't running, or `baseURL` points to the wrong address or port.

## I sign in, but the app still shows me as signed out

The session cookie isn't being stored or sent.

- Check that your CORS settings include `credentials: true`.
- Check that the app's origin is in the server's `trustedOrigins`.
- If the app and server are on completely different sites (not just different subdomains), you need `sameSite: "none"` cookies over HTTPS. See [different domains](server-setup.md#when-the-app-and-server-are-on-different-domains).
- Safari blocks some third-party cookies. Serving the auth server from a subdomain of your app's domain avoids this.

## The passcode email never arrives

- Check your server logs. If `sendVerificationOTP` isn't implemented, Better Auth logs "send email verification is not implemented".
- Check the spam folder, and that your email service has SPF and DKIM set up for the sending domain.
- For security, the server answers "success" even for invalid requests, so the app can't tell you when an email wasn't sent. The server logs can.

## Passkeys don't work

- Passkeys need HTTPS, except on `localhost`.
- The server's passkey `rpID` must be your app's domain or a parent of it, and `origin` must be the app's exact address. See [Passkeys](server-setup.md#passkeys).
- If the "Continue with passkey" button is missing, the browser doesn't support passkeys, or `signInMethods.passkey` is `false`.

## A social button shows "That sign-in option isn't set up yet"

The provider is in `signInMethods.socialProviders` in the app, but not in `socialProviders` on the server. Add it on the server with its client ID and secret, or remove it from the app.

## Changing email or deleting the account says to sign in again

That's expected. Sensitive changes need a recent sign-in. Changing the email sends the user through the usual sign-in, then back to the account page, where the code goes out to the new address right away. Deleting the account shows "Sign in again" instead. You can change how recent with `session.freshAge` on the server.

## Changing email says "Change email with OTP is disabled"

The server's `emailOTP()` plugin needs `changeEmail: { enabled: true }`. See [Server setup](server-setup.md).

## "The store was used before the extension was set up"

`useBetterAuthStore()` ran before `src/boot/better-auth.ts` (or `.js`). Check that:

- the file exists and its default export is `defineBetterAuth({...})`,
- you're not calling the store at the top level of a module that's imported by a boot file listed earlier.

Restart `quasar dev` after creating the file, so the extension picks it up.

## The playground says "localhost refused to connect"

The playground needs two terminals: one for the test server and one for the app.

```bash
pnpm run server   # auth server on port 8787
pnpm dev          # app on port 9000
```

If the app starts on another port because 9000 is busy, start the server with that address:

```bash
APP_ORIGIN=http://localhost:9001 pnpm run server
```
