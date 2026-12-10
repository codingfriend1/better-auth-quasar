# Building blocks

`<BetterAuthLogin>` and `<BetterAuthAccount>` are built from smaller pieces, and every piece is exported. Use them when the [`ui` option and slots](customizing.md) aren't enough: a two-column card, your own step indicator, a different order, or only some of the account sections.

Each piece keeps its built-in behavior: error messages, loading spinners, resend cooldowns, passkey autofill, focus handling and accessibility. You only arrange them.

- [Your own sign-in layout](#your-own-sign-in-layout)
- [The flow: `useSignInFlow()`](#the-flow-usesigninflow)
- [Sign-in screens](#sign-in-screens)
- [Your own account page](#your-own-account-page)
- [Account sections](#account-sections)
- [Layout helpers](#layout-helpers)
- [Matching the look: `useUi()`](#matching-the-look-useui)

## Your own sign-in layout

Call `useSignInFlow()` in your component, then show the screen for `flow.step`. The screens find the flow by themselves, so they need no props.

```vue
<!-- src/components/SignInCard.vue -->
<template>
  <q-card flat bordered class="sign-in-card">
    <aside class="sign-in-card__aside">
      <div class="text-h6">Acme Notes</div>
      <p>Your notes, on every device.</p>
    </aside>

    <div class="sign-in-card__main">
      <SignInScreen v-if="flow.step === 'sign-in' || flow.step === 'sign-up'" />
      <PasscodeScreen
        v-else-if="
          flow.step === 'verify-email' || flow.step === 'recovery-verify'
        "
        :key="flow.step"
      />
      <PasskeySetupScreen
        v-else-if="
          flow.step === 'create-passkey' || flow.step === 'create-backup-key'
        "
        :key="flow.step"
      />
      <PasskeyNameScreen
        v-else-if="
          flow.step === 'name-passkey' || flow.step === 'name-backup-key'
        "
        :key="flow.step"
      />
      <BackupCodeScreen v-else-if="flow.step === 'backup-code'" />
      <RecoveryEmailScreen v-else-if="flow.step === 'recovery-email'" />
      <RecoveryCodeScreen
        v-else-if="
          flow.step === 'recovery-backup-code' || flow.step === 'reset-code'
        "
        :key="flow.step"
      />
      <RecoveryResultScreen v-else :key="flow.step" />
    </div>
  </q-card>
</template>

<script setup lang="ts">
import {
  BackupCodeScreen,
  PasscodeScreen,
  PasskeyNameScreen,
  PasskeySetupScreen,
  RecoveryCodeScreen,
  RecoveryEmailScreen,
  RecoveryResultScreen,
  SignInScreen,
  useSignInFlow
} from "quasar-app-extension-better-auth-quasar";

const flow = useSignInFlow();
</script>

<style scoped>
.sign-in-card {
  display: grid;
  grid-template-columns: 280px 1fr;
  max-width: 760px;
  margin-inline: auto;
}

.sign-in-card__aside {
  padding: 28px;
  background: var(--q-primary);
  color: white;
}

.sign-in-card__main {
  padding: 28px;
}
</style>
```

A working version of this is on the playground's `/examples` page, under "Your own layout".

## The flow: `useSignInFlow()`

Holds everything about signing in except the markup. Call it once, in the component whose template shows the screens.

```ts
const flow = useSignInFlow({
  view: "sign-up", // first screen. Default: "sign-in"
  redirect: false, // stay on this page when done. Default: true
  providers: ["google", "apple"], // social providers here. Default: signInMethods.socialProviders
  onSignedIn: () => console.log("Welcome!") // called when the user is signed in
});
```

`view`, `redirect` and `providers` also accept a ref or a getter, such as `() => props.view`.

### What it holds

| Property       | Type                  | What it is                                                                       |
| -------------- | --------------------- | -------------------------------------------------------------------------------- |
| `step`         | `SignInStep`          | The screen to show (see below)                                                   |
| `setupStep`    | `1 \| 2 \| 3 \| null` | During account setup: passkey, backup key, backup code. Handy for a progress bar |
| `email`        | `string`              | The email typed on the create account, recovery or reset screen                  |
| `busy`         | `string \| null`      | The action in progress, e.g. `"passkey"` or `"email"`                            |
| `error`        | `AuthError \| null`   | The latest error, with a message ready to show                                   |
| `notice`       | `string \| null`      | A short confirmation                                                             |
| `backupCode`   | `string \| null`      | The new backup code, while it's on screen                                        |
| `reviewableAt` | `Date \| null`        | When a recovery request can be reviewed                                          |
| `offerPasskey` | `boolean`             | This browser can use passkeys                                                    |
| `providers`    | `string[]`            | Social providers for the create account screen                                   |

| Step                     | Screen                 | When                                                         |
| ------------------------ | ---------------------- | ------------------------------------------------------------ |
| `"sign-in"`              | `SignInScreen`         | The start: "Sign in with a passkey" or "Lost your passkeys?" |
| `"sign-up"`              | `SignInScreen`         | Create an account: email, or a social provider               |
| `"verify-email"`         | `PasscodeScreen`       | The code emailed to a new account                            |
| `"create-passkey"`       | `PasskeySetupScreen`   | Setup step 1                                                 |
| `"name-passkey"`         | `PasskeyNameScreen`    | Setup step 1                                                 |
| `"create-backup-key"`    | `PasskeySetupScreen`   | Setup step 2, on another device or a security key            |
| `"name-backup-key"`      | `PasskeyNameScreen`    | Setup step 2                                                 |
| `"backup-code"`          | `BackupCodeScreen`     | Setup step 3: write down the backup code                     |
| `"recovery-email"`       | `RecoveryEmailScreen`  | Lost your passkeys?                                          |
| `"recovery-verify"`      | `PasscodeScreen`       | The code emailed for recovery                                |
| `"recovery-backup-code"` | `RecoveryCodeScreen`   | Enter the backup code                                        |
| `"recovery-submitted"`   | `RecoveryResultScreen` | Waiting for a team member's review                           |
| `"reset-code"`           | `RecoveryCodeScreen`   | Enter the emailed Account Security Reset code                |
| `"recovery-failed"`      | `RecoveryResultScreen` | Delete now, cancel the subscription, or wait for deletion    |

Actions:

| Action                         | What it does                                                           |
| ------------------------------ | ---------------------------------------------------------------------- |
| `signInWithPasskey()`          | Asks the browser for a passkey, then finishes or carries on with setup |
| `continueWithEmail()`          | Checks `email` and emails a code for a new account                     |
| `signUpWithProvider("google")` | Creates the account with a provider                                    |
| `verifyCode(code)`             | Checks the emailed code (sign-up or recovery)                          |
| `resendCode()`                 | Emails a new code                                                      |
| `createPasskey()`              | Creates the passkey or the backup key, depending on the step           |
| `namePasskey(name)`            | Names it and moves on                                                  |
| `finishSetup()`                | Activates the account after the backup code                            |
| `startRecovery()`              | Shows "Recover your account"                                           |
| `sendRecoveryCode()`           | Emails the recovery code                                               |
| `submitBackupCode(code)`       | Files the recovery request                                             |
| `noBackupCode()`               | Shows the choices for an account that can't be recovered               |
| `redeemResetCode(code)`        | Uses the Account Security Reset code, then sets up new passkeys        |
| `giveUp(choice)`               | `"delete"`, `"cancel-subscription"` or `"wait"`                        |
| `go(step)`                     | Shows another screen and clears messages                               |
| `back()`                       | Back to where the email was typed                                      |
| `finish()`                     | Calls `onSignedIn` and redirects                                       |

It also suggests saved passkeys in the create account email field (browser autofill), picks up an unfinished setup where it stopped (also after a refresh), fills in the reset code from the emailed link, sends signed-in users onward, and shows errors that come back from social providers (`?error=CODE`).

### Your own screen inside the flow

Mix your own markup with the built-in screens. For example, a custom first screen:

```vue
<template>
  <div v-if="flow.step === 'sign-in'">
    <h1>Welcome back</h1>
    <q-btn
      label="Use my passkey"
      :loading="flow.busy === 'passkey'"
      @click="flow.signInWithPasskey()"
    />
    <q-btn flat label="I lost my passkeys" @click="flow.startRecovery()" />
    <p v-if="flow.error" role="alert">{{ flow.error.message }}</p>
  </div>
  <!-- ...the built-in screens for every other step, as above -->
</template>
```

## Sign-in screens

All of them must be inside `<BetterAuthLogin>` or a component that calls `useSignInFlow()`.

| Component              | Shows                                                                                       | Slots             |
| ---------------------- | ------------------------------------------------------------------------------------------- | ----------------- |
| `SignInScreen`         | Sign in: passkey button and "Lost your passkeys?". Create account: email and social buttons | `terms`, `footer` |
| `PasscodeScreen`       | The emailed code, resend with a 30 second wait, "Use a different email"                     | `footer`          |
| `PasskeySetupScreen`   | "Create passkey" or "Add backup key", with the step number                                  |                   |
| `PasskeyNameScreen`    | A name for the new passkey, with a suggestion                                               |                   |
| `BackupCodeScreen`     | The backup code with copy, download and print, and "I have written it down"                 |                   |
| `RecoveryEmailScreen`  | Email for recovery, or "I have an Account Security Reset code"                              |                   |
| `RecoveryCodeScreen`   | The backup code, or the reset code                                                          |                   |
| `RecoveryResultScreen` | "Request received", or the choices after a failed recovery                                  |                   |
| `ProviderButton`       | One "Continue with Google" button. Props: `provider`, `icon-only`                           |                   |

`BackupCodeScreen` also works on its own: pass `code` and listen for `done`.

### `PasscodeScreen` outside the sign-in flow

Pass `email`, `verify` and `resend` to confirm any emailed code, such as a new email address:

```vue
<PasscodeScreen
  :email="newEmail"
  :verify="code => auth.changeEmail(newEmail, code)"
  :resend="() => auth.sendEmailChangeCode(newEmail)"
  @back="editing = true"
/>
```

`verify` and `resend` return the store's `{ data, error }` result. An error is shown on the screen and the user can try again.

## Your own account page

The account sections work on their own. Pick the ones you need, in any order:

```vue
<template>
  <q-page padding>
    <div class="account">
      <h1 class="text-h5">Settings</h1>
      <AccountEmail />
      <AccountSection title="Profile" body="How others see you.">
        <q-input v-model="name" label="Display name" outlined />
      </AccountSection>
      <AccountPasskeys />
      <AccountActions />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import {
  AccountActions,
  AccountEmail,
  AccountPasskeys,
  AccountSection
} from "quasar-app-extension-better-auth-quasar";
import { ref } from "vue";

definePage({ meta: { requiresAuth: true } });

const name = ref("");
</script>

<style scoped>
.account {
  max-width: 480px;
  margin-inline: auto;
}
</style>
```

## Account sections

| Component           | What users can do                                                                                                    | Hidden when                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `AccountEmail`      | See their email; change it after a passkey check and a code to the new address                                       | Never                           |
| `AccountPasskeys`   | Add, rename and remove passkeys. Removing one of the last two asks for a replacement first                           | Passkeys aren't supported       |
| `AccountBackupCode` | Create a new backup code after a passkey check                                                                       | Never                           |
| `AccountData`       | Request a copy of their data                                                                                         | `onDataExportRequest` isn't set |
| `AccountActions`    | Sign out; delete the account now or on a date (after a passkey check); keep an account that's scheduled for deletion | Never                           |
| `AccountSection`    | Nothing by itself: a frame for your own sections                                                                     |                                 |

`RecoveryReviewQueue` is for your team rather than your users: it lists open recovery requests with Approve and Deny, and can reset an account that has no way to sign in. Put it on a page with `meta: { roles: ["admin"] }`.

Each section shows its own errors and confirmations, right where the user is looking.

`AccountSection` props: `title`, `body`, `error` (an `AuthError`), `notice` (a string). Its default slot holds your content and its `actions` slot holds buttons at the bottom.

## Layout helpers

The pieces the screens are made of, for screens of your own that match:

| Component    | What it is                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `AuthView`   | A screen: title (`title`, `level`), description (`body`), `error` and `notice`, then your content. Slots: `header`, default, `footer` |
| `AuthDialog` | A dialog with an `AuthView` and a Cancel link. Props: `v-model`, `title`, `body`, `error`                                             |
| `AuthAlert`  | An error or confirmation box. Props: `error`, `notice`. Offers "Sign in again" when the session is too old                            |

```vue
<template>
  <AuthView
    title="Invite your team"
    body="They'll get an email to join."
    :error="error"
  >
    <q-input v-model="email" v-bind="inputProps" label="Email" />
    <q-btn v-bind="buttonProps('main')" label="Send invite" @click="invite" />
  </AuthView>
</template>

<script setup lang="ts">
import {
  AuthView,
  useUi,
  type AuthError
} from "quasar-app-extension-better-auth-quasar";
import { ref } from "vue";

const { inputProps, buttonProps } = useUi();
const email = ref("");
const error = ref<AuthError | null>(null);

async function invite() {
  // ...
}
</script>
```

## Matching the look: `useUi()`

Gives your own fields and buttons the same look as the built-in ones, following the [`ui` option](customizing.md#the-ui-option):

| Returns             | Use                                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `inputProps`        | `<q-input v-bind="inputProps" />`                                                                                           |
| `buttonProps(kind)` | `<q-btn v-bind="buttonProps('main')" />`. Kinds: `main`, `secondary`, `quiet`, `link`, `danger`, `danger-quiet`, `provider` |
| `ui`                | The resolved settings, e.g. `ui.value.color`                                                                                |

To give a group of pieces its own look, like the `ui` prop does, call `provideUi()` in the component that holds them and put its classes on your wrapper:

```ts
import { provideUi } from "quasar-app-extension-better-auth-quasar";

const { rootClass, rootStyle } = provideUi(() => ({
  shape: "square",
  dense: true
}));
// template: <div :class="rootClass" :style="rootStyle"> ...screens... </div>
```

Pieces used on their own, outside such a wrapper, style themselves, so this is optional.

## Other exports

- `useAuthAction()`: tracks one action's `busy`, `error` and `notice`, and ignores double clicks. The screens use it.
- `providerLooks` and `providerLook(name)`: display names and logos for social providers.
