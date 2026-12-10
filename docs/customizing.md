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

**passkeyOnly**

| Key                        | Default text                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `passkeyOnly.title`        | Sign in with your passkey                                                            |
| `passkeyOnly.body`         | Email passcodes are turned off for this account, so it signs in with a passkey only. |
| `passkeyOnly.lostPasskeys` | Lost your passkeys?                                                                  |

**lostPasskeys**

| Key                         | Default text                                                                                                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lostPasskeys.title`        | Lost your passkeys?                                                                                                                                                              |
| `lostPasskeys.body`         | Email our support team at {email} from your account's email address. Once we've confirmed it's you, we'll turn email passcodes back on so you can sign in and add a new passkey. |
| `lostPasskeys.bodyNoEmail`  | Contact our support team from your account's email address. Once we've confirmed it's you, we'll turn email passcodes back on so you can sign in and add a new passkey.          |
| `lostPasskeys.emailSupport` | Email support                                                                                                                                                                    |
| `lostPasskeys.emailSubject` | I lost my passkeys                                                                                                                                                               |
| `lostPasskeys.emailBody`    | Hello, I lost my passkeys and email passcodes are turned off for my account ({email}). Please help me get back in.                                                               |
| `lostPasskeys.sendCode`     | Support turned passcodes back on: send me one                                                                                                                                    |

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

**emailSignIn**

| Key                      | Default text                                                                                                                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `emailSignIn.heading`    | Email passcodes                                                                                                                                                                                                                                         |
| `emailSignIn.label`      | Allow one-time passcodes sent to your email                                                                                                                                                                                                             |
| `emailSignIn.bodyOn`     | You can sign in with a passcode (or link) sent to your email. Turning this off makes your account safer: someone who gets into your email can't use it to sign in. But if you lose your passkeys, you'll have to email our support team to get back in. |
| `emailSignIn.bodyOff`    | You sign in with a passkey only. Someone who gets into your email can't use it to sign in. If you lose your passkeys, email our support team to get back in.                                                                                            |
| `emailSignIn.offTitle`   | Turn off email passcodes?                                                                                                                                                                                                                               |
| `emailSignIn.offBody`    | You'll sign in with a passkey only. If you lose every passkey, you'll need to email our support team, and wait for them to confirm it's you, before you can get back in. Consider adding a second passkey, such as a security key, first.               |
| `emailSignIn.offConfirm` | Turn off                                                                                                                                                                                                                                                |
| `emailSignIn.turnedOff`  | Email passcodes are off. You'll sign in with a passkey.                                                                                                                                                                                                 |
| `emailSignIn.turnedOn`   | Email passcodes are on.                                                                                                                                                                                                                                 |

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

These are shown when something goes wrong. Codes come from Better Auth or from this extension. To show your server's own text instead, see [`errorMessages`](options.md#errormessages).

Codes are matched in any style, so `INVALID_OTP`, `invalid_otp` and `invalid-otp` (as [Hono Kit](server-setup.md#hono-kit-and-hono-startup) sends it) are the same code.

| Code                                        | Default message                                                                                                            |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `INVALID_OTP`                               | The passcode you entered is incorrect. Please try again or request a new one.                                              |
| `OTP_EXPIRED`                               | This passcode has expired. Please request a new one.                                                                       |
| `TOO_MANY_ATTEMPTS`                         | Too many incorrect attempts. Please request a new passcode.                                                                |
| `INVALID_EMAIL`                             | Please enter a valid email address, like name@example.com.                                                                 |
| `EMAIL_IS_THE_SAME`                         | That is already your email address.                                                                                        |
| `EMAIL_ALREADY_IN_USE`                      | That email address is already used by another account.                                                                     |
| `INVALID_TOKEN`                             | This sign-in link is invalid or has already been used. Please request a new one.                                           |
| `EXPIRED_TOKEN`                             | This sign-in link has expired. Please request a new one.                                                                   |
| `TOKEN_EXPIRED`                             | This sign-in link has expired. Please request a new one.                                                                   |
| `NEW_USER_SIGNUP_DISABLED`                  | No account was found for this email address.                                                                               |
| `AUTH_CANCELLED`                            | Passkey sign-in was cancelled. You can try again or use a passcode instead.                                                |
| `ERROR_CEREMONY_ABORTED`                    | Passkey setup was cancelled. You can try again whenever you are ready.                                                     |
| `REGISTRATION_CANCELLED`                    | Passkey setup was cancelled. You can try again whenever you are ready.                                                     |
| `ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED` | This device already has a passkey for your account.                                                                        |
| `PREVIOUSLY_REGISTERED`                     | This device already has a passkey for your account.                                                                        |
| `AUTHENTICATION_FAILED`                     | We couldn't verify that passkey. Please try again or use a passcode instead.                                               |
| `PASSKEY_NOT_FOUND`                         | That passkey isn't registered with this account. Please use a passcode instead.                                            |
| `PASSKEYS_NOT_SUPPORTED`                    | This browser doesn't support passkeys. Please use a passcode instead.                                                      |
| `PASSKEY_REQUIRED`                          | Add a passkey before turning off email passcodes, so you can still sign in.                                                |
| `LAST_PASSKEY`                              | This is your only passkey, and email passcodes are turned off. Add another passkey first, or turn email passcodes back on. |
| `USER_NOT_FOUND`                            | No account was found for that email address.                                                                               |
| `SESSION_NOT_FRESH`                         | For your security, please sign in again before making this change.                                                         |
| `SESSION_EXPIRED`                           | Your session has expired. Please sign in again.                                                                            |
| `UNAUTHORIZED`                              | Please sign in to continue.                                                                                                |
| `FORBIDDEN`                                 | You don't have permission to do that.                                                                                      |
| `VALIDATION_ERROR`                          | Please check what you entered and try again.                                                                               |
| `TOO_MANY_REQUESTS`                         | Too many requests. Please wait a moment and try again.                                                                     |
| `NETWORK_ERROR`                             | We couldn't reach the server. Please check your connection and try again.                                                  |
| `SERVER_ERROR`                              | Something went wrong on our end. Please try again in a moment.                                                             |
| `DATA_EXPORT_UNAVAILABLE`                   | Downloading your data isn't available right now.                                                                           |
| `UNKNOWN_ERROR`                             | Something went wrong. Please try again.                                                                                    |
| `UNKNOWN_PROVIDER`                          | That sign-in option isn't available.                                                                                       |
| `PROVIDER_NOT_FOUND`                        | That sign-in option isn't set up yet. Please use another way to sign in.                                                   |
| `ACCOUNT_NOT_LINKED`                        | This email already has an account. Sign in with your email first, then you can use this option.                            |
| `OAUTH_CODE_VERIFICATION_FAILED`            | Signing in with that provider didn't finish. Please try again.                                                             |
| `STATE_MISMATCH`                            | Signing in with that provider didn't finish. Please try again.                                                             |
| `STATE_NOT_FOUND`                           | Signing in with that provider didn't finish. Please try again.                                                             |
| `NO_CODE`                                   | Signing in with that provider didn't finish. Please try again.                                                             |
| `INVALID_CALLBACK_REQUEST`                  | Signing in with that provider didn't finish. Please try again.                                                             |
| `ACCESS_DENIED`                             | Sign-in was cancelled. You can try again or use your email instead.                                                        |
| `EMAIL_NOT_FOUND`                           | That provider didn't share your email address. Please use your email to sign in instead.                                   |
| `UNABLE_TO_LINK_ACCOUNT`                    | We couldn't connect that sign-in option to your account. Please sign in with your email.                                   |
| `SIGNUP_DISABLED`                           | No account was found. New sign-ups aren't open right now.                                                                  |
