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
      <ChooseMethodScreen v-else-if="flow.step === 'choose-method'" />
      <LostPasskeysScreen v-else-if="flow.step === 'lost-passkeys'" />
      <PasscodeScreen v-else-if="flow.step === 'passcode'" />
      <LinkSentScreen v-else-if="flow.step === 'link-sent'" />
      <PasskeySetupScreen v-else-if="flow.step === 'passkey-setup'" />
    </div>
  </q-card>
</template>

<script setup lang="ts">
import {
  ChooseMethodScreen,
  LostPasskeysScreen,
  LinkSentScreen,
  PasscodeScreen,
  PasskeySetupScreen,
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

| Property       | Type                | What it is                                                                           |
| -------------- | ------------------- | ------------------------------------------------------------------------------------ |
| `step`         | `SignInStep`        | The screen to show (see below)                                                       |
| `email`        | `string`            | The email typed on the first screen                                                  |
| `busy`         | `string \| null`    | The action in progress: `"email"`, `"passkey"`, `"link"`, or a provider              |
| `error`        | `AuthError \| null` | The latest error, with a `message` ready to show                                     |
| `notice`       | `string \| null`    | A short confirmation, such as "We sent a new link."                                  |
| `offerPasskey` | `boolean`           | This browser can use passkeys and they're turned on                                  |
| `providers`    | `string[]`          | Social providers to show: the `providers` option, or `signInMethods.socialProviders` |
| `redirectTo`   | `string`            | Where the user goes when done                                                        |

| Step              | Screen               | When                                                                                                                  |
| ----------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `"sign-in"`       | `SignInScreen`       | The start                                                                                                             |
| `"sign-up"`       | `SignInScreen`       | "Create your account"                                                                                                 |
| `"choose-method"` | `ChooseMethodScreen` | A returning user who used a passkey on this device before, or whose account turned email passcodes off (passkey only) |
| `"lost-passkeys"` | `LostPasskeysScreen` | Email passcodes are off and the passkeys are lost: how to reach support                                               |
| `"passcode"`      | `PasscodeScreen`     | A passcode was emailed                                                                                                |
| `"link-sent"`     | `LinkSentScreen`     | A sign-in link was emailed                                                                                            |
| `"passkey-setup"` | `PasskeySetupScreen` | Signed in without a passkey: offer to create one                                                                      |

### What it does

| Action                         | What happens                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------ |
| `continueWithEmail()`          | Checks `email`, then offers a passkey (if used here before, or passkey only) or sends a passcode |
| `sendCode()`                   | Emails a passcode and shows the passcode screen                                                  |
| `verifyCode(code)`             | Signs in with the passcode                                                                       |
| `resendCode()`                 | Emails a new passcode                                                                            |
| `sendLink()` / `resendLink()`  | Emails a sign-in link                                                                            |
| `signInWithPasskey()`          | Asks the browser for a passkey                                                                   |
| `signInWithProvider("google")` | Goes to the provider's sign-in page                                                              |
| `createPasskey()`              | Creates a passkey, then finishes                                                                 |
| `finish()`                     | Calls `onSignedIn`, then goes to `redirectTo` (unless `redirect` is false)                       |
| `go(step)`                     | Shows another screen and clears messages                                                         |
| `back()`                       | Returns to the screen where the email was typed                                                  |

It also suggests saved passkeys in the email field (browser autofill), sends signed-in users onward, and shows errors that come back from sign-in links and social providers (`?error=CODE`).

### Your own screen inside the flow

Mix your own markup with the built-in screens. For example, a custom first screen:

```vue
<template>
  <form
    v-if="flow.step === 'sign-in'"
    @submit.prevent="flow.continueWithEmail()"
  >
    <h1>Welcome back</h1>
    <q-input
      v-model="flow.email"
      label="Work email"
      type="email"
      :error="!!flow.error"
      :error-message="flow.error?.message"
    />
    <q-btn type="submit" label="Next" :loading="flow.busy === 'email'" />
  </form>
  <PasscodeScreen v-else-if="flow.step === 'passcode'" />
  <PasskeySetupScreen v-else-if="flow.step === 'passkey-setup'" />
  <ChooseMethodScreen v-else-if="flow.step === 'choose-method'" />
  <LinkSentScreen v-else-if="flow.step === 'link-sent'" />
</template>
```

## Sign-in screens

All of them must be inside `<BetterAuthLogin>` or a component that calls `useSignInFlow()`.

| Component            | Shows                                                                                              | Slots                                    |
| -------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `SignInScreen`       | Email field, Continue, passkey and social buttons, sign up / sign in link                          | `terms`, `footer`                        |
| `ChooseMethodScreen` | "Use passkey" or "Use passcode"; for passkey-only accounts, "Use passkey" or "Lost your passkeys?" |
| `LostPasskeysScreen` | "Email support" (with `supportEmail`), and "send me one" once support turned passcodes back on     |                                          |
| `PasscodeScreen`     | The passcode field, resend with a 30 second wait, "Use a different email"                          | `footer` (holds the sign-in link button) |
| `LinkSentScreen`     | "Check your email", resend link                                                                    |                                          |
| `PasskeySetupScreen` | "Create passkey" or "Skip for now"                                                                 |                                          |
| `ProviderButton`     | One "Continue with Google" button. Props: `provider`, `icon-only`                                  |                                          |

### `PasscodeScreen` outside the sign-in flow

Pass `email`, `verify` and `resend` to confirm any emailed code, such as a change of email:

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
      <AccountEmailSignIn />
      <AccountActions />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import {
  AccountActions,
  AccountEmail,
  AccountPasskeys,
  AccountEmailSignIn,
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

| Component            | What users can do                                                | Hidden when                       |
| -------------------- | ---------------------------------------------------------------- | --------------------------------- |
| `AccountEmail`       | See their email and whether it's verified, change it in a dialog | Never                             |
| `AccountPasskeys`    | Add, rename and remove passkeys                                  | Passkeys are off or not supported |
| `AccountEmailSignIn` | The "Allow one-time passcodes sent to your email" switch         | Never                             |
| `AccountData`        | Request a copy of their data                                     | `onDataExportRequest` isn't set   |
| `AccountActions`     | Sign out, or delete the account after confirming                 | Never                             |
| `AccountSection`     | Nothing by itself: a frame for your own sections                 |                                   |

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
