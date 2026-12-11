# Store

`useBetterAuthStore()` is a Pinia store with the signed-in user and every action the components use. Use it to show who's signed in, check roles, or build your own screens.

```ts
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

const auth = useBetterAuthStore();
```

- [State](#state)
- [How actions report errors](#how-actions-report-errors)
- [Signing in](#signing-in)
- [Passkeys](#passkeys)
- [Account](#account)
- [Session](#session)
- [Roles](#roles)
- [Text](#text)
- [The Better Auth client](#the-better-auth-client)
- [Admin: `useBetterAuthAdmin()`](#admin-usebetterauthadmin)
- [Examples](#examples)

## State

| Property                 | Type                  | What it is                                                                                                   |
| ------------------------ | --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `user`                   | `AuthUser \| null`    | The signed-in user: `id`, `email`, `emailVerified`, `name`, `image`, `role`, and any fields your server adds |
| `session`                | `AuthSession \| null` | The current session: `id`, `expiresAt`, …                                                                    |
| `isAuthenticated`        | `boolean`             | `true` when someone is signed in                                                                             |
| `isLoading`              | `boolean`             | `true` until the first session check finishes                                                                |
| `hasPasskeyOnThisDevice` | `boolean`             | A passkey was used or created in this browser before                                                         |
| `emailSignInEnabled`     | `boolean`             | The signed-in user allows one-time passcodes sent to their email (`user.emailSignInEnabled !== false`)       |
| `passkeysSupported`      | `boolean`             | This browser can use passkeys                                                                                |
| `canExportData`          | `boolean`             | The app set `onDataExportRequest`                                                                            |
| `captchaEnabled`         | `boolean`             | A bot check runs before emails are sent (the [`captcha`](options.md#captcha) option)                         |
| `options`                | object                | Your settings, with defaults filled in                                                                       |

The store stays up to date by itself: after signing in or out, when the window regains focus, and when the user signs in or out in another tab.

## How actions report errors

Actions never throw. Each returns `{ data, error }`:

```ts
const { error } = await auth.sendSignInCode(email);

if (error) {
  error.code; // stable, for your code: "INVALID_EMAIL"
  error.message; // plain language, for users: "Please enter a valid email address, like name@example.com."
}
```

Messages never reveal internals or whether an email has an account. You can change any of them with the [`messages` option](customizing.md#changing-the-text), or show your server's own text with [`errorMessages: "server"`](options.md#errormessages).

Errors are understood in both of these shapes:

- Better Auth's default: `{ "code": "INVALID_OTP", "message": "Invalid OTP" }`
- [Problem Details](https://www.rfc-editor.org/rfc/rfc9457) (`application/problem+json`), as sent by Hono Kit: `{ "status": 400, "title": "Bad Request", "detail": "Invalid OTP", "code": "invalid-otp" }`

Common codes:

| Code                | When                                      |
| ------------------- | ----------------------------------------- |
| `INVALID_EMAIL`     | The email doesn't look valid              |
| `INVALID_OTP`       | Wrong passcode                            |
| `OTP_EXPIRED`       | The passcode expired                      |
| `TOO_MANY_ATTEMPTS` | Too many wrong passcodes                  |
| `TOO_MANY_REQUESTS` | The server's rate limit was hit           |
| `AUTH_CANCELLED`    | The user closed the passkey prompt        |
| `SESSION_NOT_FRESH` | A sensitive change needs a recent sign-in |
| `NETWORK_ERROR`     | The server couldn't be reached            |
| `SERVER_ERROR`      | The server had a problem                  |

The full list is in [Customizing](customizing.md#error-messages).

## Signing in

### `sendSignInCode(email)`

Emails a one-time passcode. Works for new and existing accounts, so it's used for both sign-in and sign-up. The email is trimmed and lowercased for you.

```ts
const { error } = await auth.sendSignInCode("jane@example.com");
```

### `signInWithCode(email, code)`

Signs in with the passcode. Creates the account if it's new. Spaces in the code are ignored.

```ts
const { error } = await auth.signInWithCode("jane@example.com", "123456");
```

### `sendSignInLink(email, redirectTo?)`

Emails a magic link. When opened, it signs the user in and goes to `redirectTo` (default: `routes.afterSignIn`). New users land on the sign-in page to set up a passkey.

```ts
const { error } = await auth.sendSignInLink("jane@example.com", "/welcome");
```

### `signInWithPasskey({ autoFill? })`

Opens the browser's passkey prompt. With `autoFill: true`, it waits quietly until the user picks a passkey from the email field's suggestions instead (the field needs `autocomplete="username webauthn"`).

```ts
const { error } = await auth.signInWithPasskey();
```

### `signInWithProvider(provider, redirectTo?)`

Goes to the provider's sign-in page, such as `"google"`. The provider must be listed in `signInMethods.socialProviders` and set up on the server.

```ts
await auth.signInWithProvider("google");
```

## Passkeys

| Action                    | Returns                      | What it does                      |
| ------------------------- | ---------------------------- | --------------------------------- |
| `addPasskey(name?)`       | `{ data, error }`            | Creates a passkey on this device  |
| `listPasskeys()`          | `{ data: Passkey[], error }` | The user's passkeys, newest first |
| `renamePasskey(id, name)` | `{ data, error }`            | Renames one                       |
| `removePasskey(id)`       | `{ data, error }`            | Removes one                       |

```ts
const { data: passkeys } = await auth.listPasskeys();
// [{ id, name, createdAt, deviceType }]
```

## Account

### `sendEmailChangeCode(newEmail)` and `changeEmail(newEmail, code)`

Changing the email takes two steps, so the user proves they own the new address.

```ts
await auth.sendEmailChangeCode("jane@new-domain.com");
// the user receives a passcode at the new address
const { error } = await auth.changeEmail("jane@new-domain.com", "123456");
```

### `setEmailSignIn(enabled)`

Turns "Allow one-time passcodes sent to your email" on or off. Off means the account signs in with a passkey only. Turning it off needs a passkey (`PASSKEY_REQUIRED` otherwise), and both directions need a recent sign-in (`SESSION_NOT_FRESH`).

```ts
const { error } = await auth.setEmailSignIn(false);
```

### `enableEmailSignInFor(email)`

For your support team (the admin role): turns email passcodes back on for a customer who lost their passkeys, after you've confirmed it's them. Uses the admin plugin's `listUsers` and `updateUser`.

```ts
const { error } = await auth.enableEmailSignInFor("jane@example.com");
```

### `requestDataExport()`

Calls your `onDataExportRequest` with the current user.

### `signOut()`

Signs out. The local state is cleared even if the server can't be reached.

### `deleteAccount({ callbackURL? })`

Permanently deletes the account and signs out. Needs a recent sign-in, otherwise returns `SESSION_NOT_FRESH`.

If the server confirms deletions by email (`sendDeleteAccountVerification`), nothing is deleted yet: `data.emailSent` is `true` and the user stays signed in. The account goes when they open the emailed link, which then sends them to `callbackURL`. `<BetterAuthAccount />` passes your `afterSignOut` page and shows "Check your email".

```ts
const { data, error } = await auth.deleteAccount({
  callbackURL: "https://app.example.com/goodbye"
});
if (error?.code === "SESSION_NOT_FRESH") {
  // ask the user to sign in again
} else if (data?.emailSent) {
  // tell them to open the link in their email
}
```

## Session

| Action             | What it does                                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ready()`          | Resolves once the first session check is done. Safe to call often                                                                                  |
| `refresh()`        | Fetches the session from the server again                                                                                                          |
| `getToken()`       | A JWT for your APIs, or `null` when signed out. See [JWTs](jwt.md)                                                                                 |
| `reauthenticate()` | Asks the user to prove it's them again (the [`reauthenticate`](options.md#reauthenticate) option, or their passkey). Resolves `true` when they did |

```ts
await auth.ready();
if (auth.isAuthenticated) {
  // ...
}
```

## Roles

### `hasRole(role)`

`true` when the user has the role, or any of the roles in a list.

```ts
auth.hasRole("admin");
auth.hasRole(["admin", "editor"]);
```

Roles are read from `user.role` by default. See [`getRoles`](options.md#getroles).

## Text

### `text(key, values?)`

Returns a piece of interface text, with your `messages` overrides and `{placeholders}` filled in. Handy when building your own screens so wording stays consistent.

```ts
auth.text("signIn.title"); // "Sign in"
auth.text("signIn.withProvider", { provider: "Google" }); // "Continue with Google"
```

## The Better Auth client

For anything the store doesn't cover, use Better Auth's client. `auth.call()` runs any client call with the store's handling: a `{ data, error }` result with a friendly message, the bot check, and the [`reauthenticate`](options.md#reauthenticate) retry.

```ts
const { data: sessions, error } = await auth.call(client =>
  client.listSessions()
);
```

Or use the client directly. It's already configured with your `baseURL`, plugins and bot check.

```ts
import { useBetterAuthClient } from "quasar-app-extension-better-auth-quasar";

const client = useBetterAuthClient();
const { data: sessions } = await client.listSessions();
```

## Admin: `useBetterAuthAdmin()`

A second store for your support team, for servers with Better Auth's [`admin()` plugin](https://www.better-auth.com/docs/plugins/admin). Only apps that use it include it. Every action returns `{ data, error }` and follows the [`reauthenticate`](options.md#reauthenticate) option, so a server that asks for a recent sign-in before admin changes needs no extra code.

```ts
import { useBetterAuthAdmin } from "quasar-app-extension-better-auth-quasar";

const admin = useBetterAuthAdmin();
const { data, error } = await admin.listUsers({
  searchValue: "jane",
  limit: 20
});
```

| Action                                     | What it does                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| `listUsers(query?)`                        | `{ users, total }`, with `searchValue`, `filterField`, `sortBy`, `limit`, `offset`… |
| `getUser(userId)`                          | One user                                                                            |
| `updateUser(userId, data)`                 | Changes any fields, including ones your server adds                                 |
| `setRole(userId, role)`                    | Sets a role, or a list of roles                                                     |
| `banUser(userId, { reason?, expiresIn? })` | Bans and signs them out everywhere. `expiresIn` is in seconds                       |
| `unbanUser(userId)`                        | Lifts a ban                                                                         |
| `listUserSessions(userId)`                 | Their active sessions                                                               |
| `revokeUserSession(sessionToken)`          | Signs them out of one session                                                       |
| `revokeUserSessions(userId)`               | Signs them out everywhere                                                           |
| `removeUser(userId)`                       | Deletes the account                                                                 |
| `hasPermission(permissions)`               | Whether the signed-in admin may do something, e.g. `{ user: ["ban"] }`              |
| `setEmailSignIn(userId, enabled)`          | Turns email passcodes on or off for someone                                         |
| `enableEmailSignInFor(email)`              | Finds someone by email and turns email passcodes back on                            |

## Examples

**Header with the user's email and a sign-out button:**

```vue
<template>
  <q-toolbar>
    <q-toolbar-title>Acme</q-toolbar-title>

    <template v-if="auth.isAuthenticated">
      <q-btn flat no-caps :label="auth.user?.email" to="/account" />
      <q-btn flat no-caps label="Sign out" @click="signOut" />
    </template>
    <q-btn v-else flat no-caps label="Sign in" to="/sign-in" />
  </q-toolbar>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

const auth = useBetterAuthStore();
const router = useRouter();

async function signOut() {
  await auth.signOut();
  await router.push("/");
}
</script>
```

**Show something only to admins:**

```vue
<q-btn v-if="auth.hasRole('admin')" label="Admin panel" to="/admin" />
```

**A minimal passcode form of your own:**

```vue
<template>
  <q-form v-if="!codeSent" @submit="sendCode">
    <q-input v-model="email" type="email" label="Email" autocomplete="email" />
    <q-btn type="submit" label="Continue" :loading="busy" />
  </q-form>

  <q-form v-else @submit="verify">
    <q-input
      v-model="code"
      label="Passcode"
      inputmode="numeric"
      autocomplete="one-time-code"
    />
    <q-btn type="submit" label="Sign in" :loading="busy" />
  </q-form>

  <p v-if="message" role="alert">{{ message }}</p>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

const auth = useBetterAuthStore();
const email = ref("");
const code = ref("");
const codeSent = ref(false);
const busy = ref(false);
const message = ref("");

async function sendCode() {
  busy.value = true;
  const { error } = await auth.sendSignInCode(email.value);
  busy.value = false;
  message.value = error?.message ?? "";
  codeSent.value = !error;
}

async function verify() {
  busy.value = true;
  const { error } = await auth.signInWithCode(email.value, code.value);
  busy.value = false;
  message.value = error?.message ?? "";
}
</script>
```
