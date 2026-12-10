# Customizing

The components are designed to fit into any Quasar app without changes. When you want them to look or read differently, start at the top of this page and go only as far as you need.

- [The `ui` option](#the-ui-option)
- [Colors and dark mode](#colors-and-dark-mode)
- [Sizes, spacing and shapes](#sizes-spacing-and-shapes)
- [Changing the text](#changing-the-text)
- [Translating](#translating)
- [Theme examples](#theme-examples)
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
    color: "secondary", // any Quasar brand color
    socialButtons: "icons", // "full" | "icons": logo-only social buttons in one row
    dark: true // dark text and fields, e.g. on a dark card. Default: follows Quasar
  }
});
```

Or for one component, with the `ui` prop. It only overrides what it sets:

```vue
<BetterAuthLogin :ui="{ shape: 'square', dense: true }" />
```

| Setting         | Default        | What it changes                                                                                                     |
| --------------- | -------------- | ------------------------------------------------------------------------------------------------------------------- |
| `inputStyle`    | `"outlined"`   | Text fields, the same as QInput's `outlined`, `filled`, `standout`… The passcode field follows                      |
| `shape`         | `"default"`    | Corners of fields, buttons and boxes. `rounded` gives pill-shaped buttons                                           |
| `dense`         | `false`        | Smaller fields and buttons, and less space between them                                                             |
| `color`         | `"primary"`    | Buttons, links, focus rings and the passcode cursor                                                                 |
| `socialButtons` | `"full"`       | `"icons"`: logo-only buttons side by side, like `[G] [M] [Apple]`. Screen readers still hear "Continue with Google" |
| `dark`          | follows Quasar | `true` for a dark card on a light page, `false` for a light card on a dark page                                     |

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
    "passkeyCreate.body":
      "Sign in with your fingerprint or face. It's faster and safer than a password.",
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

## Theme examples

Three complete sign-in pages for made-up companies, each built with only the `ui` prop, slots and a little CSS. They're on the playground's `/examples` page, and the full code is in [`playground/src/components/examples/themes`](../playground/src/components/examples/themes).

![Tidepool, Crumb and Harbor Health sign-in pages](images/themes.png)

| Theme             | For                     | What it uses                                                                                             |
| ----------------- | ----------------------- | -------------------------------------------------------------------------------------------------------- |
| **Tidepool**      | A budgeting app         | `dark: true`, logo-only social row, a dark glass card, the logo in the `header` slot                     |
| **Crumb**         | A bakery's ordering app | `filled` fields, `rounded` shape, a split layout with the brand story beside the form, `terms` slot      |
| **Harbor Health** | A patient portal        | Defaults with larger, high-contrast text, full social buttons with names, a help line, a custom `footer` |

### Giving a page its own brand color

Quasar's brand colors are CSS variables, so a wrapper can set its own without changing the rest of your app:

```css
.tidepool {
  --q-primary: #5ec4b6;
}
```

Buttons, links and focus rings inside it then use that color.

### Copy-paste: a dark card with your logo and logo-only social buttons

```vue
<template>
  <q-page class="sign-in-page">
    <div class="sign-in-card">
      <BetterAuthLogin
        :providers="['google', 'microsoft', 'apple']"
        :ui="{ dark: true, socialButtons: 'icons' }"
      >
        <template #header>
          <div class="brand">
            <img src="~assets/logo.svg" alt="" width="36" height="36" />
            <span>Tidepool</span>
          </div>
        </template>
      </BetterAuthLogin>
      <p class="note"
        >No password to remember. We email you a code, or you use a passkey.</p
      >
    </div>
  </q-page>
</template>

<style scoped>
.sign-in-page {
  --q-primary: #5ec4b6;
  display: grid;
  place-items: center;
  padding: 48px 20px;
  background: radial-gradient(
    120% 80% at 50% 0%,
    #12404a,
    #0b2b33 55%,
    #071c22
  );
}

.sign-in-card {
  width: 100%;
  max-width: 420px;
  padding: 36px 32px 28px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 18px;
  background: rgba(10, 36, 43, 0.82);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 28px;
  color: #e6f4f1;
  font-size: 1.25rem;
  font-weight: 600;
}

/* A light brand color needs dark button text to stay readable */
.sign-in-card :deep(.ba-button.bg-primary) {
  color: #06262c !important;
}

.note {
  margin: 20px 0 0;
  color: rgba(230, 244, 241, 0.55);
  font-size: 0.8125rem;
  text-align: center;
}
</style>
```

### Good practice for sign-in pages

- **Show your logo and name** above the form, so people know where they're signing in.
- **Say what signing in gets them**, in one line or a small preview, like Crumb's order card.
- **Keep contrast high.** Check text and button colors with a contrast checker, especially on dark or brand-colored backgrounds.
- **Use logo-only social buttons only for well-known brands** (Google, Microsoft, Apple). Less familiar providers read better with their name.
- **Offer help** where people get stuck: a phone number or support link, like Harbor Health's.
- **Check it at phone width.** Everything here works down to 320px wide.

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

| Key               | Default text           |
| ----------------- | ---------------------- |
| `common.back`     | Back                   |
| `common.cancel`   | Cancel                 |
| `common.continue` | Continue               |
| `common.email`    | Email                  |
| `common.or`       | or                     |
| `common.copy`     | Copy                   |
| `common.copied`   | Copied.                |
| `common.download` | Download               |
| `common.print`    | Print                  |
| `common.step`     | Step {step} of {total} |

**signIn**

| Key                   | Default text                           |
| --------------------- | -------------------------------------- |
| `signIn.title`        | Sign in                                |
| `signIn.body`         | Use your passkey or your security key. |
| `signIn.withPasskey`  | Sign in with a passkey                 |
| `signIn.lostPasskeys` | Lost your passkeys?                    |
| `signIn.toSignUp`     | New here?                              |
| `signIn.toSignUpLink` | Create an account                      |

**signUp**

| Key                   | Default text                                                                    |
| --------------------- | ------------------------------------------------------------------------------- |
| `signUp.title`        | Create your account                                                             |
| `signUp.body`         | You'll set up a passkey on this device and a backup security key. No passwords. |
| `signUp.submit`       | Continue                                                                        |
| `signUp.withProvider` | Continue with {provider}                                                        |
| `signUp.toSignIn`     | Already have an account?                                                        |
| `signUp.toSignInLink` | Sign in                                                                         |

**passcode**

| Key                    | Default text                                                       |
| ---------------------- | ------------------------------------------------------------------ |
| `passcode.title`       | Check your email                                                   |
| `passcode.body`        | We sent a {length}-digit code to your email. Enter it to continue. |
| `passcode.label`       | Code                                                               |
| `passcode.submit`      | Continue                                                           |
| `passcode.resend`      | Resend code                                                        |
| `passcode.resendIn`    | Resend in {seconds}s                                               |
| `passcode.resent`      | We sent a new code.                                                |
| `passcode.changeEmail` | Use a different email                                              |

**passkeyCreate**

| Key                    | Default text                                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `passkeyCreate.title`  | Create your passkey                                                                                                          |
| `passkeyCreate.body`   | Your device will ask for your face, fingerprint or screen lock. Biometric data stays on your device and is never sent to us. |
| `passkeyCreate.submit` | Create passkey                                                                                                               |

**backupKey**

| Key                | Default text                                                                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backupKey.title`  | Add your backup key                                                                                                                                        |
| `backupKey.body`   | If you lose this device, your backup key gets you back in. We recommend a FIDO security key such as a YubiKey. You can also use another phone or computer. |
| `backupKey.submit` | Add backup key                                                                                                                                             |

**passkeyName**

| Key                         | Default text                                                 |
| --------------------------- | ------------------------------------------------------------ |
| `passkeyName.title`         | Name this passkey                                            |
| `passkeyName.body`          | Give it a name you'll recognize, like "MacBook" or "iPhone". |
| `passkeyName.backupTitle`   | Name your backup key                                         |
| `passkeyName.backupBody`    | Give it a name you'll recognize, like "YubiKey on keyring".  |
| `passkeyName.label`         | Name                                                         |
| `passkeyName.defaultBackup` | Backup key                                                   |

**backupCode**

| Key                   | Default text                                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `backupCode.title`    | Write down your backup code                                                                                                                                              |
| `backupCode.body`     | If you ever lose both your passkey and your backup key, you'll need this code to recover your account. Write it down and keep it somewhere safe. We can't show it again. |
| `backupCode.label`    | Your backup code                                                                                                                                                         |
| `backupCode.confirm`  | I have written down my backup code                                                                                                                                       |
| `backupCode.finish`   | Finish                                                                                                                                                                   |
| `backupCode.fileName` | backup-code.txt                                                                                                                                                          |
| `backupCode.fileText` | Backup code for {email} {code} Use it only if you lose both your passkey and your backup key.                                                                            |

**recovery**

| Key                      | Default text                                                     |
| ------------------------ | ---------------------------------------------------------------- |
| `recovery.title`         | Recover your account                                             |
| `recovery.body`          | Enter your account email. We'll send a code to confirm it's you. |
| `recovery.haveResetCode` | I have an Account Security Reset code                            |
| `recovery.backToSignIn`  | Back to sign in                                                  |

**recoveryBackupCode**

| Key                          | Default text                                                        |
| ---------------------------- | ------------------------------------------------------------------- |
| `recoveryBackupCode.title`   | Enter your backup code                                              |
| `recoveryBackupCode.body`    | Enter the backup code you wrote down when you created your account. |
| `recoveryBackupCode.label`   | Backup code                                                         |
| `recoveryBackupCode.missing` | I don't have my backup code                                         |

**recoverySubmitted**

| Key                       | Default text                                                                                                                                                                                                                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `recoverySubmitted.title` | Request received                                                                                                                                                                                                                                                     |
| `recoverySubmitted.body`  | For your security, a team member will review this request. This takes until at least {date}. We'll email {email} an Account Security Reset code once it's approved. If you find your passkey or backup key in the meantime, just sign in: that cancels this request. |
| `recoverySubmitted.done`  | Done                                                                                                                                                                                                                                                                 |

**resetCode**

| Key               | Default text                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| `resetCode.title` | Enter your Account Security Reset code                                                                              |
| `resetCode.body`  | Enter the reset code from our email. Your old passkeys and backup code will be removed, and you'll set up new ones. |
| `resetCode.label` | Reset code                                                                                                          |

**recoveryFailed**

| Key                                    | Default text                                                                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `recoveryFailed.title`                 | We couldn't recover your account                                                                                                        |
| `recoveryFailed.body`                  | We weren't able to verify that this account is yours. You can choose what happens next.                                                 |
| `recoveryFailed.delete`                | Delete my account now                                                                                                                   |
| `recoveryFailed.deleteConfirmTitle`    | Delete your account?                                                                                                                    |
| `recoveryFailed.deleteConfirmBody`     | This permanently removes your account and data, and ends your subscription. This can't be undone.                                       |
| `recoveryFailed.deleteConfirm`         | Yes, delete my account                                                                                                                  |
| `recoveryFailed.cancelSubscription`    | Cancel my subscription                                                                                                                  |
| `recoveryFailed.wait`                  | Do nothing                                                                                                                              |
| `recoveryFailed.waitBody`              | Your account will be deleted automatically on {date}. If you find your passkey or backup key before then, sign in to keep your account. |
| `recoveryFailed.subscriptionCancelled` | Your subscription was cancelled and you won't be charged again. Your account stays until {date}.                                        |
| `recoveryFailed.deleted`               | Your account and its data were deleted, and your subscription was ended.                                                                |

**account**

| Key                              | Default text                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------- |
| `account.title`                  | Account                                                                                            |
| `account.emailHeading`           | Primary email address                                                                              |
| `account.emailBody`              | This email address will be used to contact you if necessary.                                       |
| `account.verified`               | Verified                                                                                           |
| `account.verifiedBody`           | This email address has been verified.                                                              |
| `account.unverified`             | Not verified                                                                                       |
| `account.changeEmail`            | Change email address                                                                               |
| `account.passkeysHeading`        | Passkeys                                                                                           |
| `account.passkeysBody`           | You sign in with a passkey and a backup key. Keep at least two.                                    |
| `account.addPasskey`             | Add passkey                                                                                        |
| `account.passkeyAdded`           | Passkey added.                                                                                     |
| `account.passkeyCreated`         | Added {date}                                                                                       |
| `account.passkeyUnnamed`         | Passkey                                                                                            |
| `account.renamePasskey`          | Rename                                                                                             |
| `account.renamePasskeyTitle`     | Rename passkey                                                                                     |
| `account.passkeyName`            | Name                                                                                               |
| `account.save`                   | Save                                                                                               |
| `account.removePasskey`          | Remove                                                                                             |
| `account.removePasskeyTitle`     | Remove this passkey?                                                                               |
| `account.removePasskeyBody`      | You won't be able to sign in with {name} anymore.                                                  |
| `account.removePasskeyConfirm`   | Remove passkey                                                                                     |
| `account.replacePasskeyTitle`    | Create a new passkey first                                                                         |
| `account.replacePasskeyBody`     | You need two passkeys to keep your account safe. Create a new one now, or {name} won't be removed. |
| `account.replacePasskeyConfirm`  | Create new passkey                                                                                 |
| `account.keepPasskey`            | Keep this passkey                                                                                  |
| `account.passkeyReplaced`        | {name} was replaced with your new passkey.                                                         |
| `account.backupCodeHeading`      | Backup code                                                                                        |
| `account.backupCodeBody`         | Your backup code was created on {date}. You need it only if you lose both passkeys.                |
| `account.backupCodeNew`          | Create a new backup code                                                                           |
| `account.backupCodeConfirmTitle` | Create a new backup code?                                                                          |
| `account.backupCodeConfirmBody`  | Your current backup code will stop working. Confirm with your passkey to continue.                 |
| `account.backupCodeDone`         | Your new backup code is ready. The old one no longer works.                                        |
| `account.confirmWithPasskey`     | Confirm with passkey                                                                               |
| `account.dataHeading`            | Your data                                                                                          |
| `account.downloadData`           | Download your data                                                                                 |
| `account.signOut`                | Sign out                                                                                           |
| `account.deleteAccount`          | Delete account                                                                                     |
| `account.deletionScheduled`      | Your account will be deleted on {date}.                                                            |
| `account.cancelDeletion`         | Keep my account                                                                                    |
| `account.deletionCancelled`      | Your account will not be deleted.                                                                  |

**changeEmail**

| Key                       | Default text                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| `changeEmail.title`       | Change email address                                                                           |
| `changeEmail.confirmBody` | First, confirm it's you with your passkey or backup key.                                       |
| `changeEmail.body`        | Enter the new email address you want to use for this account. We'll send a code to confirm it. |
| `changeEmail.newEmail`    | New email                                                                                      |
| `changeEmail.submit`      | Send code                                                                                      |
| `changeEmail.done`        | Your email address was changed to {email}.                                                     |

**dataExport**

| Key                 | Default text                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `dataExport.title`  | Download your data                                                                                              |
| `dataExport.body`   | We'll prepare a copy of the personal data associated with your account. The download will be available shortly. |
| `dataExport.submit` | Request download                                                                                                |
| `dataExport.done`   | Request received. We'll email you when your download is ready.                                                  |

**deleteAccount**

| Key                       | Default text                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `deleteAccount.title`     | Delete account                                                                                                                        |
| `deleteAccount.body`      | This will permanently remove your account and all associated data, and end your subscription. You can delete it now or choose a date. |
| `deleteAccount.submit`    | Delete now                                                                                                                            |
| `deleteAccount.onDate`    | Delete on this date                                                                                                                   |
| `deleteAccount.dateLabel` | Date                                                                                                                                  |

**review**

| Key                     | Default text                                                                                                                                 |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `review.title`          | Account recovery requests                                                                                                                    |
| `review.empty`          | No open requests.                                                                                                                            |
| `review.requested`      | Requested {date}                                                                                                                             |
| `review.reviewableFrom` | Can be reviewed from {date}                                                                                                                  |
| `review.approved`       | Approved: reset code sent                                                                                                                    |
| `review.approve`        | Approve                                                                                                                                      |
| `review.deny`           | Deny                                                                                                                                         |
| `review.resetHeading`   | Reset an account                                                                                                                             |
| `review.resetBody`      | For an account that can't sign in at all, such as an older account with no passkey. Removes its passkeys and emails a reset code right away. |
| `review.resetSubmit`    | Reset passkeys and send code                                                                                                                 |
| `review.resetDone`      | A reset code was emailed to {email}.                                                                                                         |

## Error messages

These are shown when something goes wrong. Codes come from Better Auth or from this extension. To show your server's own text instead, see [`errorMessages`](options.md#errormessages).

Codes are matched in any style, so `INVALID_OTP`, `invalid_otp` and `invalid-otp` (as [Hono Kit](server-setup.md#hono-kit-and-hono-startup) sends it) are the same code.

| Code                                        | Default message                                                                                            |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `INVALID_OTP`                               | The code you entered is incorrect. Please try again or request a new one.                                  |
| `OTP_EXPIRED`                               | This code has expired. Please request a new one.                                                           |
| `TOO_MANY_ATTEMPTS`                         | Too many incorrect attempts. Please request a new code.                                                    |
| `INVALID_EMAIL`                             | Please enter a valid email address, like name@example.com.                                                 |
| `EMAIL_IS_THE_SAME`                         | That is already your email address.                                                                        |
| `EMAIL_ALREADY_IN_USE`                      | That email address is already used by another account.                                                     |
| `AUTH_CANCELLED`                            | Passkey sign-in was cancelled. Try again, or choose Lost your passkeys? if you can't use them anymore.     |
| `ERROR_CEREMONY_ABORTED`                    | That was cancelled. You can try again whenever you're ready.                                               |
| `REGISTRATION_CANCELLED`                    | Passkey setup was cancelled. You can try again whenever you're ready.                                      |
| `ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED` | That device already has a passkey for this account. Use a security key or a different device.              |
| `PREVIOUSLY_REGISTERED`                     | That device already has a passkey for this account. Use a security key or a different device.              |
| `AUTHENTICATION_FAILED`                     | We couldn't verify that passkey. Please try again, or choose Lost your passkeys?                           |
| `PASSKEY_NOT_FOUND`                         | That passkey isn't registered with any account. Try another, or choose Lost your passkeys?                 |
| `PASSKEYS_NOT_SUPPORTED`                    | This browser can't use passkeys. Please use an up-to-date browser such as Safari, Chrome, Edge or Firefox. |
| `PASSKEY_MINIMUM`                           | Your account needs two passkeys. Create a new one before removing this one.                                |
| `PASSKEYS_REQUIRED`                         | Please create both passkeys first.                                                                         |
| `ACCOUNT_SETUP_INCOMPLETE`                  | Please finish setting up your passkeys and backup code first.                                              |
| `BACKUP_CODE_REQUIRED`                      | Please create your backup code first.                                                                      |
| `BACKUP_CODE_INVALID`                       | That backup code doesn't match. Check it and try again.                                                    |
| `RESET_CODE_INVALID`                        | That reset code doesn't match. Check the email and try again.                                              |
| `RESET_CODE_EXPIRED`                        | This reset code has expired or was tried too many times. Please start account recovery again.              |
| `USE_PASSKEY_TO_SIGN_IN`                    | You already have an account. Sign in with your passkey.                                                    |
| `INVALID_DELETION_DATE`                     | Please choose a date in the future.                                                                        |
| `REVIEW_TOO_EARLY`                          | This request can't be reviewed yet.                                                                        |
| `REQUEST_NOT_FOUND`                         | This request was already handled.                                                                          |
| `USER_NOT_FOUND`                            | No account was found for that email address.                                                               |
| `SESSION_NOT_FRESH`                         | For your security, please confirm with your passkey before making this change.                             |
| `SESSION_EXPIRED`                           | Your session has expired. Please sign in again.                                                            |
| `UNAUTHORIZED`                              | Please sign in to continue.                                                                                |
| `FORBIDDEN`                                 | You don't have permission to do that.                                                                      |
| `VALIDATION_ERROR`                          | Please check what you entered and try again.                                                               |
| `TOO_MANY_REQUESTS`                         | Too many requests. Please wait a moment and try again.                                                     |
| `NETWORK_ERROR`                             | We couldn't reach the server. Please check your connection and try again.                                  |
| `SERVER_ERROR`                              | Something went wrong on our end. Please try again in a moment.                                             |
| `DATA_EXPORT_UNAVAILABLE`                   | Downloading your data isn't available right now.                                                           |
| `UNKNOWN_ERROR`                             | Something went wrong. Please try again.                                                                    |
| `UNKNOWN_PROVIDER`                          | That sign-in option isn't available.                                                                       |
| `PROVIDER_NOT_FOUND`                        | That sign-in option isn't set up yet. Please use another way to sign in.                                   |
| `ACCOUNT_NOT_LINKED`                        | You already have an account. Sign in with your passkey.                                                    |
| `OAUTH_CODE_VERIFICATION_FAILED`            | Signing in with that provider didn't finish. Please try again.                                             |
| `STATE_MISMATCH`                            | Signing in with that provider didn't finish. Please try again.                                             |
| `STATE_NOT_FOUND`                           | Signing in with that provider didn't finish. Please try again.                                             |
| `NO_CODE`                                   | Signing in with that provider didn't finish. Please try again.                                             |
| `INVALID_CALLBACK_REQUEST`                  | Signing in with that provider didn't finish. Please try again.                                             |
| `ACCESS_DENIED`                             | That was cancelled. You can try again or use your email instead.                                           |
| `EMAIL_NOT_FOUND`                           | That provider didn't share your email address. Please create your account with your email instead.         |
| `UNABLE_TO_LINK_ACCOUNT`                    | You already have an account. Sign in with your passkey.                                                    |
| `SIGNUP_DISABLED`                           | No account was found. New sign-ups aren't open right now.                                                  |
