# Components

Two components cover the whole flow. Both are registered globally, so you can use them in any page without importing.

- [`<BetterAuthLogin>`](#betterauthlogin)
- [`<BetterAuthAccount>`](#betterauthaccount)
- [Importing them yourself](#importing-them-yourself)

To rearrange the screens or sections themselves, see [Building blocks](building-blocks.md).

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
        (email passcodes turned off for this account, as known on this device?)
           yes: Sign in with your passkey ──► passkey ──► done
                  └─ Lost your passkeys? ──► Email support (they turn passcodes back on)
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

| Prop        | Type                     | Default                         | What it does                                                        |
| ----------- | ------------------------ | ------------------------------- | ------------------------------------------------------------------- |
| `view`      | `"sign-in" \| "sign-up"` | `"sign-in"`                     | The first screen to show                                            |
| `redirect`  | `boolean`                | `true`                          | Go to the next page when done. Set to `false` to handle it yourself |
| `providers` | `string[]`               | `signInMethods.socialProviders` | Social providers to show here, e.g. `['google', 'apple']`           |
| `ui`        | `UiOptions`              | app's `ui`                      | How it looks. See [the `ui` option](customizing.md#the-ui-option)   |

### Events

| Event       | When                                                            |
| ----------- | --------------------------------------------------------------- |
| `signed-in` | The user is signed in and has finished or skipped passkey setup |

### Slots

| Slot     | Props          | Where                                                                          |
| -------- | -------------- | ------------------------------------------------------------------------------ |
| `header` |                | Above every screen, e.g. your logo. Stays in place as the screens change       |
| `terms`  |                | On "Create your account", above the button, e.g. a terms notice                |
| `footer` | `{ step, go }` | Replaces the "Need an account? Sign up" line. `go("sign-up")` switches screens |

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

**With your logo and a terms notice:**

```vue
<template>
  <q-page class="flex flex-center q-pa-lg">
    <BetterAuthLogin>
      <template #header>
        <img
          src="~assets/logo.svg"
          alt="Acme"
          width="40"
          height="40"
          class="q-mb-lg"
        />
      </template>
      <template #terms>
        <p class="text-caption text-grey-7 q-my-none">
          By creating an account you agree to our <a href="/terms">terms</a>.
        </p>
      </template>
    </BetterAuthLogin>
  </q-page>
</template>
```

**Logo-only social buttons in one row:**

```vue
<BetterAuthLogin
  :providers="['google', 'microsoft', 'apple']"
  :ui="{ socialButtons: 'icons' }"
/>
```

**Your own wording for switching between sign in and sign up:**

```vue
<BetterAuthLogin>
  <template #footer="{ step, go }">
    <span>{{ step === "sign-in" ? "New patient?" : "Already registered?" }}</span>
    <q-btn
      flat
      dense
      no-caps
      color="primary"
      :label="step === 'sign-in' ? 'Create your account' : 'Sign in'"
      @click="go(step === 'sign-in' ? 'sign-up' : 'sign-in')"
    />
  </template>
</BetterAuthLogin>
```

**A different look for this page only:**

```vue
<BetterAuthLogin
  :ui="{ inputStyle: 'filled', shape: 'rounded', color: 'secondary' }"
/>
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
| Email passcodes       | Turn "Allow one-time passcodes sent to your email" off or on | Always                        |
| Your data             | Request a copy of their data                                 | `onDataExportRequest` is set  |
| Sign out / Delete     | Sign out, or permanently delete the account after confirming | Always                        |

Changing the email and confirming a deletion open in a dialog, so the user never loses their place. Messages appear inside the section they belong to.

Turning email passcodes off asks for confirmation and explains that, without passcodes, a user who loses their passkeys has to email support. It needs at least one passkey, and the last passkey can't be removed while it's off.

Deleting the account, changing the email and the email passcode switch need a recent sign-in. If the session is too old, the user sees "For your security, please sign in again before making this change." with a "Sign in again" link that brings them back here afterwards.

### Props

| Prop | Type        | Default    | What it does                                                      |
| ---- | ----------- | ---------- | ----------------------------------------------------------------- |
| `ui` | `UiOptions` | app's `ui` | How it looks. See [the `ui` option](customizing.md#the-ui-option) |

### Slots

| Slot              | Where                                                    |
| ----------------- | -------------------------------------------------------- |
| `header`          | Above the "Account" title, e.g. your logo                |
| `before-sections` | Your own sections, above the email section               |
| `after-sections`  | Your own sections, above "Sign out" and "Delete account" |

Wrap your own sections in `<AccountSection>` so they match:

```vue
<template>
  <BetterAuthAccount>
    <template #after-sections>
      <AccountSection
        title="Email updates"
        body="Choose which emails you'd like to get from us."
        :notice="saved ? 'Saved.' : null"
      >
        <q-toggle
          v-model="news"
          label="Product news"
          @update:model-value="save"
        />
      </AccountSection>
    </template>
  </BetterAuthAccount>
</template>

<script setup lang="ts">
import { AccountSection } from "quasar-app-extension-better-auth-quasar";
import { ref } from "vue";

const news = ref(true);
const saved = ref(false);

async function save() {
  // await api.saveEmailPreferences({ news: news.value });
  saved.value = true;
}
</script>
```

Put it on a page protected with `meta: { requiresAuth: true }`.

## Importing them yourself

Both are also exported, for example to register them under different names or use them in a component library:

```ts
import {
  BetterAuthAccount,
  BetterAuthLogin
} from "quasar-app-extension-better-auth-quasar";
```
