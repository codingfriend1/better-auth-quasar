# Store

`useBetterAuthStore()` is a Pinia store with the signed-in user and every action the components use. Use it to show who's signed in, check roles, or build your own screens.

```ts
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

const auth = useBetterAuthStore();
```

- [State](#state)
- [How actions report errors](#how-actions-report-errors)
- [Signing in](#signing-in)
- [Creating an account](#creating-an-account)
- [Passkeys](#passkeys)
- [Lost passkeys](#lost-passkeys)
- [Support team](#support-team)
- [Account](#account)
- [Session](#session)
- [Roles](#roles)
- [Text](#text)
- [The Better Auth client](#the-better-auth-client)
- [Examples](#examples)

## State

| Property            | Type                  | What it is                                                                                                   |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `user`              | `AuthUser \| null`    | The signed-in user: `id`, `email`, `emailVerified`, `name`, `image`, `role`, and any fields your server adds |
| `session`           | `AuthSession \| null` | The current session: `id`, `expiresAt`, …                                                                    |
| `isAuthenticated`   | `boolean`             | `true` when someone is signed in                                                                             |
| `isSetupComplete`   | `boolean`             | `true` once the account has its passkey and backup key (`user.accountStatus` is `"active"`)                  |
| `isLoading`         | `boolean`             | `true` until the first session check finishes                                                                |
| `passkeysSupported` | `boolean`             | This browser can use passkeys                                                                                |
| `canExportData`     | `boolean`             | The app set `onDataExportRequest`                                                                            |
| `options`           | object                | Your settings, with defaults filled in                                                                       |

The store stays up to date by itself: after signing in or out, when the window regains focus, and when the user signs in or out in another tab.

## How actions report errors

Actions never throw. Each returns `{ data, error }`:

```ts
const { error } = await auth.startSignUp(email);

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

| Code                | When                                            |
| ------------------- | ----------------------------------------------- |
| `INVALID_EMAIL`     | The email doesn't look valid                    |
| `INVALID_OTP`       | Wrong emailed code                              |
| `OTP_EXPIRED`       | The emailed code expired                        |
| `TOO_MANY_ATTEMPTS` | Too many wrong codes                            |
| `TOO_MANY_REQUESTS` | The server's rate limit was hit                 |
| `AUTH_CANCELLED`    | The user closed the passkey prompt              |
| `PASSKEY_MINIMUM`   | Removing would leave fewer than two passkeys    |
| `REVIEW_TOO_EARLY`  | Support acted before an account's wait was over |
| `SESSION_NOT_FRESH` | A sensitive change needs a passkey check first  |
| `NETWORK_ERROR`     | The server couldn't be reached                  |
| `SERVER_ERROR`      | The server had a problem                        |

The full list is in [Customizing](customizing.md#error-messages).

## Signing in

Accounts sign in with a passkey, and only with a passkey. There's no email field on the sign-in screen, so nobody can use it to find out which emails have accounts.

### `signInWithPasskey({ autoFill? })`

Opens the browser's passkey prompt. With `autoFill: true`, it waits quietly until the user picks a passkey from an email field's suggestions instead (the field needs `autocomplete="username webauthn"`). If the account hasn't finished setting up, `isSetupComplete` stays `false` and the sign-in screens continue with setup.

```ts
const { error } = await auth.signInWithPasskey();
```

### `confirmWithPasskey()`

The same passkey prompt, used right before sensitive changes (changing the email, deleting the account). The server treats the session as fresh for a few minutes afterwards.

## Creating an account

A new account is: a confirmed email, a passkey, and a backup key (a second passkey, ideally a security key). Until both passkeys exist the account is `pending`: the server lets it do nothing but finish setting up, and deletes it if it's left unfinished. The second passkey makes it `active`.

| Action                         | What it does                                                                                                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `startSignUp(email)`           | Emails a 6-digit code. If the email already has an account, the server emails a note instead; the screen looks the same |
| `verifyEmailCode(email, code)` | Confirms the email and creates the `pending` account, signed in. Also takes a reset code from support                   |
| `signUpWithProvider(provider)` | Creates the account with a social provider (it confirms the email), then comes back to the setup screens                |
| `addPasskey(name?)`            | Creates a passkey (see [Passkeys](#passkeys)); call it twice, with a different device the second time                   |

```ts
await auth.startSignUp("jane@example.com");
await auth.verifyEmailCode("jane@example.com", "123456");
await auth.addPasskey("MacBook");
await auth.addPasskey("YubiKey"); // a different device: the same one can't hold two
await auth.refresh(); // the account is now active
```

## Passkeys

Every account keeps at least two passkeys.

| Action                      | Returns                      | What it does                                                                          |
| --------------------------- | ---------------------------- | ------------------------------------------------------------------------------------- |
| `addPasskey(name?)`         | `{ data: Passkey, error }`   | Creates a passkey; asks for an existing one first if the server wants a fresh session |
| `listPasskeys()`            | `{ data: Passkey[], error }` | The user's passkeys, newest first                                                     |
| `renamePasskey(id, name)`   | `{ data, error }`            | Renames one                                                                           |
| `removePasskey(id)`         | `{ data, error }`            | Removes one. Fails with `PASSKEY_MINIMUM` when only two are left                      |
| `replacePasskey(id, name?)` | `{ data: Passkey, error }`   | Creates a new passkey, then removes the old one                                       |

```ts
const { data: passkeys } = await auth.listPasskeys();
// [{ id, name, createdAt, deviceType }]
```

## Lost passkeys

Users who lost both passkeys contact your support team (the [`supportEmail`](options.md#supportemail) option puts the address on the "Lost your passkeys?" screen). There's no self-service recovery: a person checks every request.

1. Support removes the account's passkeys right away with `lockAccount(email)`, for example when a security key was stolen. The account is now `locked` and nobody can sign in.
2. After a waiting period (7 days by default, set on the server), support sends a reset code with `sendResetCode(email)`. It's Better Auth's own emailed sign-in code, and it works only for that account, only for a few days.
3. The user enters it with `verifyEmailCode(email, code)` (the screens do this under "I have a reset code"), then sets up a new passkey and backup key like a new account.

If the review fails, support deletes the account after a longer wait (60 days by default) with `deleteLockedAccount(userId)`. The server ends the subscription first.

## Support team

For team members with the reviewer role (by default `admin`). `<RecoveryReviewQueue />` uses these.

| Action                        | What it does                                                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `listLockedAccounts()`        | Locked accounts with their waits (`lockedAt`, `resetAllowedAt`, `deleteAllowedAt`), via the admin plugin's `listUsers` |
| `lockAccount(email)`          | Removes every passkey and signs the account out everywhere, now. Starts the waits                                      |
| `sendResetCode(email)`        | After the wait: lets the account sign in with an emailed code for a few days, and emails the first one                 |
| `deleteLockedAccount(userId)` | After the longer wait: deletes the account, via the admin plugin's `removeUser`                                        |

## Account

### `sendEmailChangeCode(newEmail)` and `changeEmail(newEmail, code)`

Changing the email takes a passkey check, then a code sent to the new address, so the change comes from the account's owner and the new address really works.

```ts
await auth.confirmWithPasskey();
await auth.sendEmailChangeCode("jane@new-domain.com");
// the user receives a code at the new address
const { error } = await auth.changeEmail("jane@new-domain.com", "123456");
```

### `requestDataExport()`

Calls your `onDataExportRequest` with the current user.

### `signOut()`

Signs out. The local state is cleared even if the server can't be reached.

### `deleteAccount()`

Permanently deletes the account now. Call `confirmWithPasskey()` first, otherwise it returns `SESSION_NOT_FRESH`.

```ts
const confirmed = await auth.confirmWithPasskey();
if (!confirmed.error) await auth.deleteAccount();
```

### `scheduleDeletion(date)` and `cancelDeletion()`

Deletes the account on a date the user picks (call `confirmWithPasskey()` first), and ends the subscription then. `user.deleteAfter` holds the date; `cancelDeletion()` clears it.

## Session

| Action       | What it does                                                       |
| ------------ | ------------------------------------------------------------------ |
| `ready()`    | Resolves once the first session check is done. Safe to call often  |
| `refresh()`  | Fetches the session from the server again                          |
| `getToken()` | A JWT for your APIs, or `null` when signed out. See [JWTs](jwt.md) |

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
auth.text("signUp.withProvider", { provider: "Google" }); // "Continue with Google"
```

## The Better Auth client

For anything the store doesn't cover, use Better Auth's client directly. It's already configured with your `baseURL` and plugins.

```ts
import { useBetterAuthClient } from "quasar-app-extension-better-auth-quasar";

const client = useBetterAuthClient();
const { data: sessions } = await client.listSessions();
```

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

**A sign-in button of your own:**

```vue
<template>
  <q-btn label="Sign in with a passkey" :loading="busy" @click="signIn" />
  <p v-if="message" role="alert">{{ message }}</p>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

const auth = useBetterAuthStore();
const router = useRouter();
const busy = ref(false);
const message = ref("");

async function signIn() {
  busy.value = true;
  const { error } = await auth.signInWithPasskey();
  busy.value = false;
  message.value = error?.message ?? "";
  if (error) return;
  // Not finished setting up yet: the sign-in page picks up where they stopped
  await router.push(auth.isSetupComplete ? "/" : "/sign-in");
}
</script>
```
