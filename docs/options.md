# Options

All settings go in `src/boot/better-auth.ts` (`.js` in a JavaScript app), which the extension created when you installed it. Every option is optional. Most apps only set `baseURL`.

```ts
import { defineBetterAuth } from "quasar-app-extension-better-auth-quasar";

export default defineBetterAuth({
  baseURL: "https://api.example.com"
});
```

- [`baseURL`](#baseurl)
- [`basePath`](#basepath)
- [`signInMethods`](#signinmethods)
- [`routes`](#routes)
- [`routeGuards`](#routeguards)
- [`getRoles`](#getroles)
- [`jwt`](#jwt)
- [`passcodeLength`](#passcodelength)
- [`onDataExportRequest`](#ondataexportrequest)
- [`messages`](#messages)
- [`errorMessages`](#errormessages)
- [`ui`](#ui)
- [`captcha`](#captcha)
- [`reauthenticate`](#reauthenticate)
- [Full example](#full-example)

## `baseURL`

Where your Better Auth server runs.

- Type: `string`
- Default: the current site

```ts
baseURL: "https://api.example.com";
```

Leave it out when the server is on the same domain as the app. It's required for [SSR](ssr.md).

## `basePath`

The path where Better Auth is mounted on your server.

- Type: `string`
- Default: `"/api/auth"`

```ts
basePath: "/auth";
```

## `signInMethods`

Which ways to sign in are offered. The emailed passcode is always available.

| Setting           | Type       | Default | What it does                                                            |
| ----------------- | ---------- | ------- | ----------------------------------------------------------------------- |
| `passkey`         | `boolean`  | `true`  | "Continue with passkey", and offering a passkey after the first sign-in |
| `magicLink`       | `boolean`  | `true`  | "Email me a sign-in link instead" on the passcode screen                |
| `socialProviders` | `string[]` | `[]`    | A button for each provider, in this order                               |

```ts
signInMethods: {
  passkey: true,
  magicLink: false,
  socialProviders: ["google", "apple"]
}
```

Each social provider must also be set up on your server. See [Social sign-in](server-setup.md#social-sign-in).

## `routes`

The pages the extension sends users to.

| Setting        | Default          | Used for                                                               |
| -------------- | ---------------- | ---------------------------------------------------------------------- |
| `signIn`       | `"/sign-in"`     | Where signed-out users go when a page needs them signed in             |
| `account`      | `"/account"`     | Where users come back to after signing in again for a sensitive change |
| `afterSignIn`  | `"/"`            | Where to go after signing in, unless they came from another page       |
| `afterSignOut` | same as `signIn` | Where to go after signing out or deleting the account                  |
| `noAccess`     | `"/"`            | Where signed-in users go when they lack a role a page needs            |

```ts
routes: {
  signIn: "/login",
  afterSignIn: "/dashboard",
  afterSignOut: "/"
}
```

When a signed-out user opens a protected page, they're sent to `signIn` with the page they wanted in `?redirect=`, and brought back there after signing in.

## `routeGuards`

Whether the extension protects pages based on route meta (`requiresAuth` and `roles`).

- Type: `boolean`
- Default: `true`

Set it to `false` to write your own guards. See [Protecting pages](route-guards.md#writing-your-own-guard).

## `getRoles`

How to read a user's roles, for `hasRole()` and `meta.roles`.

- Type: `(user) => string[]`
- Default: reads `user.role`, as a string (`"admin"` or `"admin,editor"`) or an array. This matches Better Auth's `admin()` plugin.

```ts
// Roles stored in a custom "permissions" field
getRoles: user => (user.permissions as string[] | undefined) ?? [];
```

## `jwt`

Turns on `getToken()`, which returns a JWT for calling your own APIs. Needs the `jwt()` plugin on your server.

- Type: `boolean`
- Default: `false`

See [JWTs](jwt.md).

## `passcodeLength`

Number of digits in the emailed passcode. Must match `otpLength` on the server.

- Type: `number`
- Default: `6`

## `onDataExportRequest`

Called when a user asks for a copy of their data on the account page. Send the request to your server here. When it's not set, the "Your data" section is hidden.

- Type: `(user) => Promise<void> | void`

```ts
onDataExportRequest: async () => {
  const response = await fetch("https://api.example.com/me/export", {
    method: "POST",
    credentials: "include"
  });
  if (!response.ok) throw new Error("Export failed");
};
```

If the function throws, the user sees a friendly error and can try again. When it succeeds, they're told: "Request received. We'll email you when your download is ready."

## `messages`

Change any text or error message the user sees. Use it to adjust wording or translate. See [Customizing](customizing.md#changing-the-text) for every key.

```ts
messages: {
  "signIn.title": "Welcome back",
  INVALID_OTP: "That code didn't work. Try again or get a new one."
}
```

## `errorMessages`

Whose words users see when something goes wrong.

- Type: `"client" | "server"`
- Default: `"client"`

| Value      | What users see                                                                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"client"` | This extension's plain-language messages. Raw server text is never shown.                                                                                                                                     |
| `"server"` | The text your server sent: Better Auth's `message`, or the `detail` of a [Problem Details](https://www.rfc-editor.org/rfc/rfc9457) response. Falls back to the extension's message when the server sent none. |

```ts
errorMessages: "server";
```

Either way:

- `error.code` stays the same, so your code can branch on it.
- Messages you set in [`messages`](#messages) always win.
- Errors that happen in the browser, like a closed passkey prompt or a lost connection, always use the extension's message.

Use `"server"` when your server writes messages meant for users, for example with [Hono Kit](server-setup.md#hono-kit-and-hono-startup). Better Auth's own messages are short and technical ("Invalid OTP"), so `"client"` reads better with a plain Better Auth server.

## `ui`

How the components look, using Quasar's own field and button styles. Applies to every component; a component's `ui` prop overrides it for that one.

| Setting         | Type                                                                   | Default        | What it does                                                          |
| --------------- | ---------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------- |
| `inputStyle`    | `"outlined" \| "filled" \| "standout" \| "underlined" \| "borderless"` | `"outlined"`   | Style of text fields, like QInput's props. The passcode field follows |
| `shape`         | `"default" \| "rounded" \| "square"`                                   | `"default"`    | Corners: slightly rounded, pill-shaped buttons, or square             |
| `dense`         | `boolean`                                                              | `false`        | Smaller fields and buttons, for tight spaces                          |
| `color`         | `string`                                                               | `"primary"`    | Quasar brand color for buttons, links and focus rings                 |
| `socialButtons` | `"full" \| "icons"`                                                    | `"full"`       | `"icons"` puts logo-only social buttons side by side in one row       |
| `dark`          | `boolean`                                                              | follows Quasar | Light or dark text and fields, e.g. a dark card on a light page       |

```ts
ui: {
  inputStyle: "filled",
  shape: "rounded",
  color: "secondary"
}
```

See [Customizing](customizing.md#the-ui-option) for pictures of each and more ways to change the look.

## `captcha`

A bot check before the requests that send email, for servers that use Better Auth's [`captcha()` plugin](https://www.better-auth.com/docs/plugins/captcha). Off unless `siteKey` (or `getToken`) is set.

| Setting     | Type                                                         | Default                                                       | What it does                                                                   |
| ----------- | ------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `provider`  | `"cloudflare-turnstile" \| "google-recaptcha" \| "hcaptcha"` |                                                               | The provider set on your server, by the same name                              |
| `siteKey`   | `string`                                                     |                                                               | Your provider's public site key. Empty or unset turns the bot check off        |
| `endpoints` | `string[]`                                                   | `["/email-otp/send-verification-otp", "/sign-in/magic-link"]` | Paths that need a token, like the server plugin's `endpoints`. `*` matches any |
| `action`    | `string`                                                     |                                                               | Action name sent with the token, for servers that set `expectedAction`         |
| `getToken`  | `() => Promise<string>`                                      |                                                               | Your own widget or another provider: return a fresh token each time            |

```ts
captcha: {
  provider: "cloudflare-turnstile",
  // Unset in development, so the check only runs where the server asks for it
  siteKey: import.meta.env.TURNSTILE_SITE_KEY
}
```

Each matching request gets a fresh, single-use token in the `x-captcha-response` header, which is where Better Auth reads it. The provider's script loads only when a protected request is about to be sent. The widget stays invisible unless the provider needs a click, and then shows inside the form (see [`CaptchaSlot`](building-blocks.md#layout-helpers)).

When the check can't finish, the action returns `CAPTCHA_FAILED` (or `CAPTCHA_UNAVAILABLE` when the script couldn't load) and the request isn't sent. The server's own captcha errors become `CAPTCHA_FAILED` too.

Copy `endpoints` from your server. See [Bot checks](server-setup.md#bot-checks-captcha) for the server side, CORS and Content Security Policy.

## `reauthenticate`

What happens when a change needs a recent sign-in ("sudo mode") and the server answers `SESSION_NOT_FRESH`. Better Auth asks for one before deleting an account, and your server can ask for one anywhere.

- Type: `false | "passkey" | (() => Promise<boolean>)`
- Default: `false`

| Value       | What happens                                                                                                    |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| `false`     | The action returns `SESSION_NOT_FRESH`, and the built-in screens offer "Sign in again"                          |
| `"passkey"` | The user is asked for their passkey, and the change is tried once more                                          |
| A function  | Show your own confirmation. Resolve `true` once the user has signed in again, and the change is tried once more |

```ts
import { Dialog } from "quasar";
import ConfirmDialog from "components/ConfirmDialog.vue";

reauthenticate: () =>
  new Promise(resolve => {
    // ConfirmDialog calls auth.signInWithPasskey() and closes with OK when it succeeds
    Dialog.create({ component: ConfirmDialog })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false));
  });
```

Changes made at the same time share one confirmation. It applies to every store action, the [admin store](store.md#admin-usebetterauthadmin), and calls made with [`auth.call()`](store.md#the-better-auth-client).

## Full example

```ts
import { defineBetterAuth } from "quasar-app-extension-better-auth-quasar";

export default defineBetterAuth({
  baseURL: process.env.AUTH_URL,

  signInMethods: {
    passkey: true,
    magicLink: true,
    socialProviders: ["google", "microsoft", "apple", "github"]
  },

  routes: {
    signIn: "/sign-in",
    account: "/account",
    afterSignIn: "/dashboard",
    afterSignOut: "/",
    noAccess: "/dashboard"
  },

  jwt: true,

  onDataExportRequest: async () => {
    await fetch(`${process.env.AUTH_URL}/me/export`, {
      method: "POST",
      credentials: "include"
    });
  },

  messages: {
    "signIn.title": "Sign in to Acme"
  },

  errorMessages: "client"
});
```
