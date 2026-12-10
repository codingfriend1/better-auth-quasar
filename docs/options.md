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
- [`adminPath`](#adminpath)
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

## `adminPath`

The path where your server serves the admin plugin's endpoints (`list-users`, `update-user`), used by [`enableEmailSignInFor()`](store.md#enableemailsigninforemail). Requests go to `baseURL` + `adminPath`.

- Type: `string`
- Default: `"/api/admin"`

Better Auth itself serves them under `basePath` (`/api/auth/admin`). Either forward `/api/admin/*` there on your server, or point `adminPath` at Better Auth's own path:

```ts
adminPath: "/api/auth/admin";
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
