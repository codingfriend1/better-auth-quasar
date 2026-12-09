# Components

Two components cover the whole flow. Both are registered globally, so you can use them in any page without importing.

- [`<BetterAuthLogin>`](#betterauthlogin)
- [`<BetterAuthAccount>`](#betterauthaccount)
- [Importing them yourself](#importing-them-yourself)

## `<BetterAuthLogin>`

Sign in and account creation, from the email field to the end of passkey setup.

```vue
<template>
  <q-page class="flex flex-center q-pa-lg">
    <BetterAuthLogin />
  </q-page>
</template>
```

### The flow

```
Sign in ──────────────┐            Create account
  email               │              email
  Continue ───────────┼──────────────── Create account
  Continue with passkey                    │
  Continue with Google…                    │
                      ▼                    ▼
        (passkey used on this device before?)
           yes: Choose how to sign in ──► passkey ──► done
           no:  Enter your passcode ◄───────────────┘
                  │       └─ Email me a sign-in link instead ─► Check your email
                  ▼
        (no passkey yet?) Set up a passkey ──► done
```

When it's done, the user goes to the page they originally wanted (`?redirect=`), or to `routes.afterSignIn`.

Users who are already signed in and open the sign-in page are sent on straight away.

### Props

| Prop       | Type                     | Default     | What it does                                                        |
| ---------- | ------------------------ | ----------- | ------------------------------------------------------------------- |
| `view`     | `"sign-in" \| "sign-up"` | `"sign-in"` | The first screen to show                                            |
| `redirect` | `boolean`                | `true`      | Go to the next page when done. Set to `false` to handle it yourself |

### Events

| Event       | When                                                            |
| ----------- | --------------------------------------------------------------- |
| `signed-in` | The user is signed in and has finished or skipped passkey setup |

### Slots

| Slot     | Props      | Replaces                                                 |
| -------- | ---------- | -------------------------------------------------------- |
| `footer` | `{ step }` | The "Need an account? Sign up" line under the email form |

### Examples

**Open on account creation:**

```vue
<BetterAuthLogin view="sign-up" />
```

**Sign in inside a dialog, without leaving the page:**

```vue
<template>
  <q-btn label="Sign in" @click="open = true" />

  <q-dialog v-model="open">
    <q-card class="q-pa-lg" style="width: 420px">
      <BetterAuthLogin :redirect="false" @signed-in="open = false" />
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";

const open = ref(false);
</script>
```

**Your own footer, for example with a terms link:**

```vue
<BetterAuthLogin>
  <template #footer="{ step }">
    <span v-if="step === 'sign-up'">
      By creating an account you agree to our <a href="/terms">terms</a>.
    </span>
  </template>
</BetterAuthLogin>
```

**With a logo above it:**

```vue
<template>
  <q-page class="flex flex-center q-pa-lg">
    <div class="column items-center q-gutter-lg">
      <img src="~assets/logo.svg" alt="Acme" width="48" height="48" />
      <BetterAuthLogin />
    </div>
  </q-page>
</template>
```

### Errors from magic links and social sign-in

When a magic link has expired or a social sign-in is cancelled, Better Auth sends the user back to the sign-in page with `?error=CODE`. `<BetterAuthLogin>` shows a plain message for it, such as "This sign-in link has expired. Please request a new one.", and removes the code from the address bar.

## `<BetterAuthAccount>`

Everything a signed-in user manages about their account.

```vue
<template>
  <q-page padding>
    <BetterAuthAccount />
  </q-page>
</template>
```

It shows these sections:

| Section               | What users can do                                            | Shown when                    |
| --------------------- | ------------------------------------------------------------ | ----------------------------- |
| Primary email address | See it and whether it's verified, change it with a passcode  | Always                        |
| Passkeys              | Add, rename and remove passkeys                              | Passkeys are on and supported |
| Your data             | Request a copy of their data                                 | `onDataExportRequest` is set  |
| Sign out / Delete     | Sign out, or permanently delete the account after confirming | Always                        |

Deleting the account and changing the email need a recent sign-in. If the session is too old, the user sees "For your security, please sign in again before making this change." with a "Sign in again" button that brings them back here afterwards.

Put it on a page protected with `meta: { requiresAuth: true }`.

## Importing them yourself

Both are also exported, for example to register them under different names or use them in a component library:

```ts
import {
  BetterAuthAccount,
  BetterAuthLogin
} from "quasar-app-extension-better-auth-quasar";
```
