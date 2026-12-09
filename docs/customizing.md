# Customizing

The components are designed to fit into any Quasar app without changes. When you want them to look or read differently, start at the top of this page and go only as far as you need.

- [The `ui` option](#the-ui-option)
- [Colors and dark mode](#colors-and-dark-mode)
- [Sizes, spacing and shapes](#sizes-spacing-and-shapes)
- [Changing the text](#changing-the-text)
- [Translating](#translating)
- [Adding your logo, terms and sections](#adding-your-logo-terms-and-sections)
- [Building your own layout](#building-your-own-layout)
- [All text keys](#all-text-keys)
- [Error messages](#error-messages)

## The `ui` option

The quickest way to match your app. It uses Quasar's own field and button styles, so the forms look like the rest of your Quasar app.

![The same sign-in screen in four looks](images/looks.png)

Set it once for every component:

```ts
// src/boot/better-auth.ts
export default defineBetterAuth({
  ui: {
    inputStyle: "filled", // "outlined" | "filled" | "standout" | "underlined" | "borderless"
    shape: "rounded", // "default" | "rounded" | "square"
    dense: false, // smaller fields and buttons
    color: "secondary" // any Quasar brand color
  }
});
```

Or for one component, with the `ui` prop. It only overrides what it sets:

```vue
<BetterAuthLogin :ui="{ shape: 'square', dense: true }" />
```

| Setting      | Default      | What it changes                                                                                |
| ------------ | ------------ | ---------------------------------------------------------------------------------------------- |
| `inputStyle` | `"outlined"` | Text fields, the same as QInput's `outlined`, `filled`, `standout`… The passcode field follows |
| `shape`      | `"default"`  | Corners of fields, buttons and boxes. `rounded` gives pill-shaped buttons                      |
| `dense`      | `false`      | Smaller fields and buttons, and less space between them                                        |
| `color`      | `"primary"`  | Buttons, links, focus rings and the passcode cursor                                            |

Try every combination on the playground's **examples** page (`pnpm dev`, then open `/examples`).

## Colors and dark mode

The components use your Quasar brand colors, so setting them in `quasar.config` or `src/css/quasar.variables.scss` changes the sign-in pages too:

```scss
// src/css/quasar.variables.scss
$primary: #4f46e5;
$negative: #dc2626;
$positive: #16a34a;
```

| Brand color | Used for                                   |
| ----------- | ------------------------------------------ |
| `primary`   | Buttons, links, focus rings                |
| `negative`  | Error messages, "Delete account", "Remove" |
| `positive`  | Confirmations, the "Verified" check        |

Dark mode follows Quasar's [Dark plugin](https://quasar.dev/quasar-plugins/dark) automatically.

## Sizes, spacing and shapes

Override these CSS variables in `src/css/app.scss`:

```scss
.ba-root {
  --ba-width: 420px; // maximum width of the forms
  --ba-radius: 6px; // corner radius of inputs, buttons and boxes
  --ba-gap: 20px; // space between parts of a screen
}
```

| Variable             | Default                 | What it controls                  |
| -------------------- | ----------------------- | --------------------------------- |
| `--ba-width`         | `380px`                 | Maximum width of the forms        |
| `--ba-radius`        | `10px`                  | Corner radius of fields and boxes |
| `--ba-button-radius` | same as `--ba-radius`   | Corner radius of buttons          |
| `--ba-accent`        | the `ui.color` color    | Passcode field focus and cursor   |
| `--ba-gap`           | `16px`                  | Space between parts of a screen   |
| `--ba-text`          | near black / near white | Main text color                   |
| `--ba-muted`         | 60% text color          | Descriptions and secondary text   |
| `--ba-border`        | 14% text color          | Borders and dividers              |
| `--ba-surface`       | 3.5% text color         | Background of the passcode field  |

Set them separately for dark mode:

```scss
.body--dark .ba-root {
  --ba-border: rgba(255, 255, 255, 0.25);
}
```

Every element has a `ba-` class (`ba-view__title`, `ba-button`, `ba-passcode`, `ba-section`, …) if you need to go further.

## Changing the text

Every word is in one place. Change any of it with the `messages` option, using the keys listed [below](#all-text-keys):

```ts
// src/boot/better-auth.ts
export default defineBetterAuth({
  messages: {
    "signIn.title": "Welcome back",
    "signUp.title": "Join Acme",
    "passkeySetup.body":
      "Next time, sign in with your fingerprint or face. It's faster and safer.",
    INVALID_OTP: "That code didn't work. Check your email and try again."
  }
});
```

Text in `{braces}`, like `{email}` or `{provider}`, is filled in for you. Keep it in your version.

## Translating

Pass a full set of messages for the user's language. With [vue-i18n](https://vue-i18n.intlify.dev) or any other source:

```ts
// src/boot/better-auth.ts
import { defineBetterAuth } from "quasar-app-extension-better-auth-quasar";

import authFrench from "src/i18n/fr/auth";

export default defineBetterAuth({
  messages: navigator.language.startsWith("fr") ? authFrench : {}
});
```

```ts
// src/i18n/fr/auth.ts
export default {
  "signIn.title": "Connexion",
  "signIn.continue": "Continuer",
  "signIn.withPasskey": "Continuer avec une clé d'accès",
  "signIn.withProvider": "Continuer avec {provider}",
  "passcode.title": "Saisissez votre code",
  INVALID_OTP:
    "Le code saisi est incorrect. Réessayez ou demandez-en un nouveau."
  // ...
};
```

Any key you leave out stays in English. `defaultMessages` is exported if you want to generate a translation file from it:

```ts
import { defaultMessages } from "quasar-app-extension-better-auth-quasar";
```

## Adding your logo, terms and sections

Slots add your own content without rebuilding anything:

```vue
<BetterAuthLogin>
  <!-- Above every screen; stays put while the screens change -->
  <template #header>
    <img src="~assets/logo.svg" alt="Acme" width="40" height="40" class="q-mb-lg" />
  </template>

  <!-- On "Create your account", above the button -->
  <template #terms>
    <p class="text-caption text-grey-7 q-my-none">
      By creating an account you agree to our <a href="/terms">terms</a>.
    </p>
  </template>
</BetterAuthLogin>
```

```vue
<BetterAuthAccount>
  <template #after-sections>
    <AccountSection title="Email updates" body="Choose which emails you'd like to get.">
      <q-toggle v-model="news" label="Product news" />
    </AccountSection>
  </template>
</BetterAuthAccount>
```

Every slot is listed in [Components](components.md).

## Building your own layout

When the layout itself needs to be different, such as a two-column card, a step indicator, or screens in a different order, put the same screens in your own template with `useSignInFlow()`. See [Building blocks](building-blocks.md).

For something completely your own, every action is also on the [store](store.md), with user-ready error messages, and `auth.text(key)` gives you the same wording.

## All text keys

**common**

| Key             | Default text |
| --------------- | ------------ |
| `common.back`   | Back         |
| `common.cancel` | Cancel       |
| `common.email`  | Email        |
| `common.or`     | or           |

**signIn**

| Key                   | Default text             |
| --------------------- | ------------------------ |
| `signIn.title`        | Sign in                  |
| `signIn.continue`     | Continue                 |
| `signIn.withPasskey`  | Continue with passkey    |
| `signIn.withProvider` | Continue with {provider} |
| `signIn.toSignUp`     | Need an account?         |
| `signIn.toSignUpLink` | Sign up                  |

**signUp**

| Key                   | Default text             |
| --------------------- | ------------------------ |
| `signUp.title`        | Create your account      |
| `signUp.submit`       | Create account           |
| `signUp.toSignIn`     | Already have an account? |
| `signUp.toSignInLink` | Sign in                  |

**chooseMethod**

| Key                     | Default text          |
| ----------------------- | --------------------- |
| `chooseMethod.title`    | Choose how to sign in |
| `chooseMethod.body`     | Select a method       |
| `chooseMethod.passkey`  | Use passkey           |
| `chooseMethod.passcode` | Use passcode          |

**passcode**

| Key                    | Default text                      |
| ---------------------- | --------------------------------- |
| `passcode.title`       | Enter your passcode               |
| `passcode.body`        | We sent a passcode to your email. |
| `passcode.label`       | Passcode                          |
| `passcode.submit`      | Continue                          |
| `passcode.resend`      | Resend passcode                   |
| `passcode.resendIn`    | Resend in {seconds}s              |
| `passcode.resent`      | We sent a new passcode.           |
| `passcode.useLink`     | Email me a sign-in link instead   |
| `passcode.changeEmail` | Use a different email             |

**link**

| Key                | Default text                                                                       |
| ------------------ | ---------------------------------------------------------------------------------- |
| `link.title`       | Check your email                                                                   |
| `link.body`        | We sent a sign-in link to your email. Open it on this device to finish signing in. |
| `link.resend`      | Resend link                                                                        |
| `link.resent`      | We sent a new link.                                                                |
| `link.usePasscode` | Enter a passcode instead                                                           |

**passkeySetup**

| Key                   | Default text                                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `passkeySetup.title`  | Set up a passkey                                                                                                            |
| `passkeySetup.body`   | Use a passkey for faster, more secure sign-ins next time. Biometric data stays only on your device and is never sent to us. |
| `passkeySetup.create` | Create passkey                                                                                                              |
| `passkeySetup.skip`   | Skip for now                                                                                                                |

**account**

| Key                            | Default text                                                                             |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| `account.title`                | Account                                                                                  |
| `account.emailHeading`         | Primary email address                                                                    |
| `account.emailBody`            | This email address will be used to contact you if necessary.                             |
| `account.verified`             | Verified                                                                                 |
| `account.verifiedBody`         | This email address has been verified.                                                    |
| `account.unverified`           | Not verified                                                                             |
| `account.changeEmail`          | Change email address                                                                     |
| `account.passkeysHeading`      | Passkeys                                                                                 |
| `account.passkeysBody`         | Sign in with your face, fingerprint, or device PIN instead of a passcode.                |
| `account.passkeysEmpty`        | You don't have any passkeys yet.                                                         |
| `account.addPasskey`           | Add passkey                                                                              |
| `account.passkeyAdded`         | Passkey added.                                                                           |
| `account.passkeyCreated`       | Added {date}                                                                             |
| `account.passkeyUnnamed`       | Passkey                                                                                  |
| `account.renamePasskey`        | Rename                                                                                   |
| `account.renamePasskeyTitle`   | Rename passkey                                                                           |
| `account.passkeyName`          | Name                                                                                     |
| `account.save`                 | Save                                                                                     |
| `account.removePasskey`        | Remove                                                                                   |
| `account.removePasskeyTitle`   | Remove this passkey?                                                                     |
| `account.removePasskeyBody`    | You won't be able to sign in with {name} anymore. You can still sign in with a passcode. |
| `account.removePasskeyConfirm` | Remove passkey                                                                           |
| `account.dataHeading`          | Your data                                                                                |
| `account.downloadData`         | Download your data                                                                       |
| `account.signOut`              | Sign out                                                                                 |
| `account.deleteAccount`        | Delete account                                                                           |

**changeEmail**

| Key                    | Default text                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `changeEmail.title`    | Change email address                                                                                            |
| `changeEmail.body`     | Enter the new email address you want to use for this account. We'll send a verification passcode to confirm it. |
| `changeEmail.newEmail` | New email                                                                                                       |
| `changeEmail.submit`   | Send verification code                                                                                          |
| `changeEmail.done`     | Your email address was changed to {email}.                                                                      |

**dataExport**

| Key                 | Default text                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `dataExport.title`  | Download your data                                                                                              |
| `dataExport.body`   | We'll prepare a copy of the personal data associated with your account. The download will be available shortly. |
| `dataExport.submit` | Request download                                                                                                |
| `dataExport.done`   | Request received. We'll email you when your download is ready.                                                  |

**deleteAccount**

| Key                         | Default text                                                                              |
| --------------------------- | ----------------------------------------------------------------------------------------- |
| `deleteAccount.title`       | Delete account                                                                            |
| `deleteAccount.body`        | This will permanently remove your account and all associated data. This cannot be undone. |
| `deleteAccount.submit`      | Yes, delete account                                                                       |
| `deleteAccount.signInAgain` | Sign in again                                                                             |

## Error messages

These are shown when something goes wrong. Codes come from Better Auth or from this extension.

| Code                                        | Default message                                                                                 |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `INVALID_OTP`                               | The passcode you entered is incorrect. Please try again or request a new one.                   |
| `OTP_EXPIRED`                               | This passcode has expired. Please request a new one.                                            |
| `TOO_MANY_ATTEMPTS`                         | Too many incorrect attempts. Please request a new passcode.                                     |
| `INVALID_EMAIL`                             | Please enter a valid email address, like name@example.com.                                      |
| `EMAIL_IS_THE_SAME`                         | That is already your email address.                                                             |
| `EMAIL_ALREADY_IN_USE`                      | That email address is already used by another account.                                          |
| `INVALID_TOKEN`                             | This sign-in link is invalid or has already been used. Please request a new one.                |
| `EXPIRED_TOKEN`                             | This sign-in link has expired. Please request a new one.                                        |
| `TOKEN_EXPIRED`                             | This sign-in link has expired. Please request a new one.                                        |
| `NEW_USER_SIGNUP_DISABLED`                  | No account was found for this email address.                                                    |
| `AUTH_CANCELLED`                            | Passkey sign-in was cancelled. You can try again or use a passcode instead.                     |
| `ERROR_CEREMONY_ABORTED`                    | Passkey setup was cancelled. You can try again whenever you are ready.                          |
| `REGISTRATION_CANCELLED`                    | Passkey setup was cancelled. You can try again whenever you are ready.                          |
| `ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED` | This device already has a passkey for your account.                                             |
| `PREVIOUSLY_REGISTERED`                     | This device already has a passkey for your account.                                             |
| `AUTHENTICATION_FAILED`                     | We couldn't verify that passkey. Please try again or use a passcode instead.                    |
| `PASSKEY_NOT_FOUND`                         | That passkey isn't registered with this account. Please use a passcode instead.                 |
| `PASSKEYS_NOT_SUPPORTED`                    | This browser doesn't support passkeys. Please use a passcode instead.                           |
| `SESSION_NOT_FRESH`                         | For your security, please sign in again before making this change.                              |
| `SESSION_EXPIRED`                           | Your session has expired. Please sign in again.                                                 |
| `UNAUTHORIZED`                              | Please sign in to continue.                                                                     |
| `TOO_MANY_REQUESTS`                         | Too many requests. Please wait a moment and try again.                                          |
| `NETWORK_ERROR`                             | We couldn't reach the server. Please check your connection and try again.                       |
| `SERVER_ERROR`                              | Something went wrong on our end. Please try again in a moment.                                  |
| `DATA_EXPORT_UNAVAILABLE`                   | Downloading your data isn't available right now.                                                |
| `UNKNOWN_ERROR`                             | Something went wrong. Please try again.                                                         |
| `UNKNOWN_PROVIDER`                          | That sign-in option isn't available.                                                            |
| `PROVIDER_NOT_FOUND`                        | That sign-in option isn't set up yet. Please use another way to sign in.                        |
| `ACCOUNT_NOT_LINKED`                        | This email already has an account. Sign in with your email first, then you can use this option. |
| `OAUTH_CODE_VERIFICATION_FAILED`            | Signing in with that provider didn't finish. Please try again.                                  |
| `STATE_MISMATCH`                            | Signing in with that provider didn't finish. Please try again.                                  |
| `STATE_NOT_FOUND`                           | Signing in with that provider didn't finish. Please try again.                                  |
| `NO_CODE`                                   | Signing in with that provider didn't finish. Please try again.                                  |
| `INVALID_CALLBACK_REQUEST`                  | Signing in with that provider didn't finish. Please try again.                                  |
| `ACCESS_DENIED`                             | Sign-in was cancelled. You can try again or use your email instead.                             |
| `EMAIL_NOT_FOUND`                           | That provider didn't share your email address. Please use your email to sign in instead.        |
| `UNABLE_TO_LINK_ACCOUNT`                    | We couldn't connect that sign-in option to your account. Please sign in with your email.        |
| `SIGNUP_DISABLED`                           | No account was found. New sign-ups aren't open right now.                                       |
