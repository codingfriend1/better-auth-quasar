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
Sign in                         Create account
  Sign in with a passkey ──► done   email ──► 6-digit code ─┐
  Lost your passkeys?               Continue with Google… ──┤
        │                                                   ▼
        │                     1. Create your passkey, name it
        │                     2. Add your backup key, name it
        │                     3. Write down your backup code ──► done
        ▼
  email ──► 6-digit code ──► backup code ──► Request received
                                   │          (team review, 7+ days)
                                   │                 │
                     "I don't have it"               ▼
                                   │          emailed Account Security Reset code
                                   ▼                 │
        Delete now / Cancel subscription / Wait      └──► steps 1–3 again ──► done
```

Signing in with a passkey at any time cancels a pending recovery. Social providers appear only on the create account screen.

When it's done, the user goes to the page they originally wanted (`?redirect=`), or to `routes.afterSignIn`.

Users who are already signed in and open the sign-in page are sent on straight away.

### Props

| Prop        | Type                     | Default                         | What it does                                                               |
| ----------- | ------------------------ | ------------------------------- | -------------------------------------------------------------------------- |
| `view`      | `"sign-in" \| "sign-up"` | `"sign-in"`                     | The first screen to show                                                   |
| `redirect`  | `boolean`                | `true`                          | Go to the next page when done. Set to `false` to handle it yourself        |
| `providers` | `string[]`               | `signInMethods.socialProviders` | Social providers for the create account screen, e.g. `['google', 'apple']` |
| `ui`        | `UiOptions`              | app's `ui`                      | How it looks. See [the `ui` option](customizing.md#the-ui-option)          |

### Events

| Event       | When                                              |
| ----------- | ------------------------------------------------- |
| `signed-in` | The user is signed in and has finished setting up |

### Slots

| Slot     | Props          | Where                                                                             |
| -------- | -------------- | --------------------------------------------------------------------------------- |
| `header` |                | Above every screen, e.g. your logo. Stays in place as the screens change          |
| `terms`  |                | On "Create your account", above the button, e.g. a terms notice                   |
| `footer` | `{ step, go }` | Replaces the "New here? Create an account" line. `go("sign-up")` switches screens |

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

### Errors from social providers

When creating an account with a provider is cancelled, or someone uses a provider for an email that already has an account, Better Auth sends the user back to the sign-in page with `?error=CODE`. `<BetterAuthLogin>` shows a plain message for it, such as "You already have an account. Sign in with your passkey.", and removes the code from the address bar.

### The link in the reset email

The Account Security Reset email links to `/sign-in?step=reset-code&email=…#code=…`. `<BetterAuthLogin>` opens the reset screen with the email and code filled in (the code travels in the `#fragment`, which browsers never send to servers), so the user only taps Continue.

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

| Section               | What users can do                                                                                                   | Shown when                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Primary email address | See it; change it after a passkey check and a code sent to the new address                                          | Always                       |
| Passkeys              | Add, rename and remove. Removing one of the last two asks for a new one first                                       | Passkeys are supported       |
| Backup code           | See when it was made; create a new one after a passkey check (the old one stops working)                            | Always                       |
| Your data             | Request a copy of their data                                                                                        | `onDataExportRequest` is set |
| Sign out / Delete     | Sign out; delete the account now or on a date, after a passkey check; keep an account that's scheduled for deletion | Always                       |

Dialogs keep the user in place, and messages appear inside the section they belong to. Every sensitive change asks for a passkey right there, so nobody has to sign out and back in.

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
