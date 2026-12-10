# Passkey-only sign-up, sign-in and account recovery: plan

> **Update (10 Dec 2026):** backup codes and self-service recovery were dropped. Users who lose both passkeys contact support, who can remove the passkeys at once, send a reset code after a wait, or delete the account after a longer wait. See `authentication-flow.md` for the current flow; the recovery sections below are kept for history.

Status: **draft v3 (10 Dec 2026). Nothing is implemented yet.**
Replaces the flow in `authentication-flow.md` (emailed passcode sign-in, optional passkeys, magic links).

## 1. Summary

- **Passkey-only is the only mode.** Passcode and magic-link sign-in are removed from the extension, the server setup, the docs and every playground example. Email codes are used only to _prove you own the email_: at email sign-up, at the start of account recovery, and to confirm a new address when changing email. **Changing email needs a passkey check, then a code sent to the new address.**
- **Terms used in this doc:**
  - **Passkey**: the main passkey, usually on the device in hand.
  - **Backup key**: a second passkey, ideally a FIDO security key (YubiKey, Titan, etc.), for when the first is lost.
  - **Backup code**: one random code the user writes down. Stored only as a one-way hash.
  - **Account Security Reset code**: emailed by the team after a recovery request is reviewed and approved.
- **Email sign-up**: email, 6-digit email code, create and name the passkey, create and name the backup key, write down the backup code. The account is not usable (and is cleaned up) until all of that is done.
- **Social sign-up** (Google, Apple, etc.) is offered on the **create account** screen only: the provider has already verified the email, so the 6-digit code is skipped. The user then creates and names the passkey and backup key and writes down the backup code, the same as email sign-up. Social providers are never a way to sign in to an existing account.
- **Sign in**: only "Sign in with a passkey" or "Lost your passkeys?". No social buttons, because every account needs its passkey anyway.
- **Recovery**: email code, then the backup code, then a review wait (default 7 days, configurable by the developer), then a team member approves and emails an Account Security Reset code, then the user enters it, creates a new passkey and backup key, and gets a new backup code.
- **If recovery fails** the user can delete the account now, cancel their subscription, or do nothing, in which case the account is deleted after a configurable grace period (default 60 days). Signing in at any point cancels this.
- **Inactive accounts** with no sign-in for a configurable period (for example 12 months) get a warning email, then are deleted. This is off by default, and **accounts with an active subscription are exempt**, unless the user has asked to cancel and delete. Users can choose the date their account is deleted.
- **Reset backup code** on the account page, after a recent sign-in: the server makes a new code, shows it once, stores only its hash and deletes the old one.

## 2. Flow diagrams

### 2.1 Entry and sign-in

```mermaid
flowchart TD
  A[Sign-in screen] -->|Sign in with a passkey| P{Browser passkey prompt}
  P -->|success| ACT{Account status}
  ACT -->|active| HOME[App / redirect target]
  ACT -->|recovery pending or deletion scheduled| CANCEL[Cancel recovery and scheduled deletion, email the user] --> HOME
  P -->|cancelled / failed| A2[Error: try again, or Lost your passkeys?]
  A -->|Create an account| SU[Email sign-up]
  A -->|Lost your passkeys?| R[Recovery flow]
```

### 2.2 Sign-up

```mermaid
flowchart TD
  S1[Enter email] -->|Continue| S2[Enter the 6-digit code we emailed]
  S2 -->|valid| PU[(Pending user + setup ticket, 60 min)]
  G[Create account: Continue with Google etc., new user only] --> PU
  PU --> S3[Create your passkey]
  S3 -->|created| S4[Name this passkey]
  S4 --> S5[Add your backup key: security key recommended]
  S5 -->|created| S6[Name your backup key]
  S6 --> S7[Write down your backup code]
  S7 -->|I have written it down| DONE[(Account activated, session created)] --> HOME[App]
  S3 & S5 -->|cancelled| RETRY[Try again / Back]
  PU -.->|not finished in 60 min| PURGE[(Pending user and its passkeys deleted)]
```

### 2.3 Account recovery

```mermaid
flowchart TD
  R0[Lost your passkeys?] --> R1[Enter email]
  R1 --> R2{What do you have?}
  R2 -->|Start recovery| R3[Enter the code we emailed]
  R2 -->|I have an Account Security Reset code, or used the link in that email| X1[Enter reset code]
  R3 -->|valid| R4[Enter your backup code]
  R4 -->|valid| R5[(Recovery request: awaiting review, reviewable after the review delay, default 7 days)]
  R5 --> R6[Request received screen + confirmation email]
  R5 -->|review delay passed| ADM{Team member reviews}
  ADM -->|approve| MAIL[Email Account Security Reset code + Set up your passkeys button, valid 7 days]
  ADM -->|deny| FAIL
  MAIL --> X1
  REP[Team member resets an account, e.g. an existing user with no passkey] --> MAIL
  X1 -->|valid| WIPE[(Old passkeys, sessions and backup code removed)]
  WIPE --> NEWPK[Create + name passkey, create + name backup key, new backup code] --> HOME[App]
  R3 -->|too many wrong codes| FAIL
  R4 -->|too many wrong / I don't have it| FAIL
  X1 -->|expired / too many wrong| FAIL
  FAIL[We could not recover your account] --> F1[Delete my account now]
  FAIL --> F2[Cancel my subscription]
  FAIL --> F3[Do nothing: deleted after the grace period]
  R5 & FAIL -.->|any successful sign-in| CANCELALL[(Request cancelled, deletion cancelled)]
```

## 3. Account states

| State                | Meaning                                                                                      | Can sign in?                                                                                               | Leaves the state when                                                                                                                                              |
| -------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pending`            | Email verified (or social sign-in) but passkey, backup key and backup code not finished      | Only into the setup steps                                                                                  | Setup done (to `active`), or 60 min pass for email sign-ups (deleted). Social pending users can resume setup from the create account screen within the same window |
| `active`             | Normal                                                                                       | Yes                                                                                                        | A recovery request is filed, or deletion is scheduled                                                                                                              |
| `recovery_review`    | Recovery request filed, waiting at least the review delay (default 7 days) for a team member | Yes, with an old passkey (this cancels the request)                                                        | Approved (to `recovery_approved`), denied (to `deletion_scheduled`), sign-in (to `active`)                                                                         |
| `needs_reset`        | Existing user with no passkey after the migration                                            | No                                                                                                         | A team member resets the account (to `recovery_approved`)                                                                                                          |
| `recovery_approved`  | Reset code emailed                                                                           | Yes (cancels)                                                                                              | Reset redeemed (to `active`), code expires (to `deletion_scheduled`)                                                                                               |
| `deletion_scheduled` | `deleteAfter` is set. Reason is `recovery_failed`, `inactive`, or `user_requested`           | Yes. Sign-in cancels `recovery_failed` and `inactive`; `user_requested` is cancelled from the account page | User deletes now, cancels, or the job deletes it after `deleteAfter`                                                                                               |

Recovery request status (separate record): `awaiting_review`, `approved`, `denied`, `redeemed`, `cancelled`, `expired`.

## 4. Screens and copy

All copy goes in `ae/src/runtime/messages.ts` so apps can override or translate it.

### Sign in (`signIn.*`)

- **Title:** Sign in
- **Body:** Use your passkey or your security key.
- Button: **Sign in with a passkey**
- Link: **Lost your passkeys?**
- Footer: New here? **Create an account**
- No email field and no social buttons: discoverable passkeys don't need one, and asking would let people probe which emails have accounts.
- Passkey cancelled: "Passkey sign-in was cancelled. Try again, or choose Lost your passkeys? if you can't use them anymore."
- Browser without passkeys: "This browser can't use passkeys. Please use an up-to-date browser such as Safari, Chrome, Edge or Firefox."

### Sign up

1. **Create your account** (`signUp.*`). Email field, **Continue**, social buttons below. Link: Already have an account? **Sign in**. Small print: "You'll set up a passkey on this device and a backup security key. No passwords."
2. **Check your email** (`verifyEmail.*`). "We sent a 6-digit code to {email}. Enter it to continue." Code field, **Continue**, **Resend code** (30 s cooldown), **Use a different email**. Skipped for social sign-up.
   - If the email already has an account, the screen looks the same; the email says "Someone tried to create an account with this email. You already have one: sign in with your passkey, or use Lost your passkeys?".
3. **Create your passkey** (`passkeyCreate.*`). "Your device will ask for your face, fingerprint or screen lock. Biometric data stays on your device and is never sent to us." **Create passkey**. "Step 1 of 3".
4. **Name this passkey** (`passkeyName.*`). "Give it a name you'll recognize, like 'MacBook' or 'iPhone'." Prefilled from the authenticator if known. **Continue**.
5. **Add your backup key** (`backupKey.*`). "If you lose this device, your backup key gets you back in. We recommend a FIDO security key such as a YubiKey. You can also use another phone or computer." **Add backup key**. "Step 2 of 3".
   - Same authenticator error: "That device already has a passkey for this account. Use a security key or a different device for your backup key."
6. **Name your backup key.** Same as step 4, e.g. "YubiKey on keyring".
7. **Write down your backup code** (`backupCode.*`). "If you ever lose both your passkey and your backup key, you'll need this code to recover your account. Write it down and keep it somewhere safe. We can't show it again." The code in large monospace (`XXXX-XXXX-XXXX-XXXX`). **Copy**, **Download**, **Print**. Checkbox "I have written down my backup code". **Finish** (disabled until checked). "Step 3 of 3".

### Lost your passkeys? (`recovery.*`)

1. **Recover your account.** "Enter your account email. We'll send a code to confirm it's you." Email field, **Continue**. Button: **I have an Account Security Reset code**.
2. **Check your email**: same verify screen as sign-up.
3. **Enter your backup code.** "Enter the backup code you wrote down when you created your account." Field, **Continue**. Link: **I don't have my backup code** (goes to the failure screen).
4. **Request received.** "For your security, a team member will review this request. This takes at least {reviewDays} days. We'll email {email} an Account Security Reset code once it's approved. If you find your passkey or backup key in the meantime, just sign in: that cancels this request." **Done**.
   - Email: "We received a request to reset the passkeys on your account. If this wasn't you, sign in now to cancel it."
5. **Enter your Account Security Reset code.** "Enter the reset code from our email. It expires {date}." Email + code fields, **Continue**. No separate emailed 6-digit code is needed here, because the reset code only works for an account that is in recovery and it was itself sent to the account email. Then "Your old passkeys and backup code have been removed." and sign-up steps 3 to 7.
   - **Shortcut button in the email:** the reset email has a **Set up your passkeys** button. It opens `/sign-in?step=reset-code` with the code in the URL fragment (`#code=…`), which browsers never send to servers or logs, so the user only has to tap **Continue**. The link is single-use and expires with the code. Typing the code by hand always works too.

### Existing users with no passkey (migration and support)

- Once passcode sign-in is removed, existing users without a passkey can't sign in on their own. A team member resets the account from the admin page (**Reset passkeys and send code**): any passkeys are deleted, the account moves to `recovery_approved`, and the user gets the same Account Security Reset email (code + button). With an account that has no passkeys and is in recovery, the code alone lets them in, straight to the passkey setup steps.
- At deploy, a migration marks users with zero passkeys `needs_reset` so the admin page can list them. Users with exactly one passkey can still sign in and are sent straight to the setup steps to add a backup key and write down a backup code.
- A team member can use the same action for any support case where the identity has been confirmed some other way.

### We couldn't recover your account (`recoveryFailed.*`)

- **Body:** "We weren't able to verify that this account is yours. You can choose what happens next."
- **Delete my account now**: confirm, "This permanently removes your account and data, and ends your subscription. This can't be undone."
- **Cancel my subscription**: "Your subscription will end and you won't be charged again. Your account stays until {deleteAfter}."
- **Do nothing**: "Your account will be deleted automatically on {deleteAfter}. If you find your passkey or backup key before then, sign in to keep your account."

### Account page changes

- **Passkeys**: "You sign in with a passkey and a backup key. Keep at least two." Removing one that would leave fewer than two opens a warning straight away: "You need two passkeys to keep your account safe. Create a new one now, or this passkey won't be removed." Buttons **Create new passkey** and **Keep this passkey**. The old passkey is removed only after the new one is created and named; cancelling leaves everything as it was.
- **Backup code** (new section): "Your backup code was created on {date}." Button **Create a new backup code**. Needs a passkey sign-in in the last 5 minutes (otherwise "For your security, sign in again first" and a passkey prompt). Shows the new code once with the same write-it-down screen; the old code stops working immediately. Confirmation email: "Your backup code was changed."
- **Delete account** (changed): choose **Delete now** or **Delete on a date** (date picker, up to the app's max). Both cancel the subscription: now, or at the chosen date (configurable). A scheduled deletion shows a banner with **Cancel deletion**.
- **Change email** (changed): two checks. (1) **Change email address** opens a passkey prompt: "Confirm it's you with your passkey or backup key." (2) After that succeeds, the new-email field appears; **Send code** emails a 6-digit code to the _new_ address only, and the user enters it on the same verify screen as sign-up. The email changes only when both pass, and the passkey approval is valid for 10 minutes. No code goes to the old address. Emails: "Your account email was changed to {new}" to the old address ("If this wasn't you, sign in and change it back, or contact us").

## 5. Data model

Added through a server plugin's `schema` so Better Auth migrations create them.

**`user` (new fields)**

| Field             | Type             | Notes                                                                           |
| ----------------- | ---------------- | ------------------------------------------------------------------------------- |
| `accountStatus`   | string           | See section 3. Default `pending`.                                               |
| `deleteAfter`     | date, nullable   |                                                                                 |
| `deletionReason`  | string, nullable | `recovery_failed` \| `inactive` \| `user_requested`                             |
| `signupExpiresAt` | date, nullable   | Pending email sign-ups only                                                     |
| `lastSignInAt`    | date             | Every successful sign-in. Backfilled from the newest session for existing users |

**`backupCode`** (one row per user; replaced, never edited)

| Field                                | Type   |
| ------------------------------------ | ------ |
| `id`, `userId` (FK, unique, cascade) | string |
| `codeHash`                           | string |
| `createdAt`                          | date   |

**`recoveryRequest`**

| Field                                                  | Type                      |
| ------------------------------------------------------ | ------------------------- |
| `id`, `userId` (FK, cascade)                           | string                    |
| `status`                                               | see section 3             |
| `createdAt`, `reviewableAt` (createdAt + review delay) | date                      |
| `reviewedAt`, `reviewedBy`, `reviewNote`               | nullable                  |
| `resetCodeHash`, `resetCodeExpiresAt`, `resetAttempts` | nullable / number         |
| `ipAddress`, `userAgent`                               | evidence for the reviewer |

**`verification`** (existing table) holds short-lived setup and recovery tickets.

### 5.1 Hashing the backup code

**Better Auth's built-in backup codes can't do this.** In the installed `better-auth` 1.7.30 source (`plugins/two-factor/backup-codes`), `twoFactor` stores backup codes as a JSON list per user, and `storeBackupCodes` only accepts `"plain"`, `"encrypted"` (reversible), or a custom `{ encrypt, decrypt }` pair, because the plugin decrypts the list to compare codes. It's also tied to two-factor sign-in, which we don't use.

So the plan uses its own `backupCode` table with a one-way hash:

- **Generate**: 16 characters from an unambiguous alphabet (no 0/O, 1/I/L), shown as `XXXX-XXXX-XXXX-XXXX`, about 80 bits, made with `crypto.getRandomValues`.
- **Store**: only `HMAC-SHA-256(pepper, normalisedCode)`. The pepper is a separate server secret (`BACKUP_CODE_PEPPER`) that isn't in the database, so a leaked database alone can't be used to test guesses. A fast keyed hash suits a long random code; scrypt (Better Auth's `ctx.context.password.hash`) is a one-line swap if preferred.
- **Show once**: the plain code exists only in the single response that displays it and is never logged.
- **Reset**: `POST /passkey-accounts/backup-code/reset`, fresh session only. In one transaction: delete the old row, insert the new hash, return the new code. Email the user that it changed.
- **Verify**: constant-time compare, rate-limited. A backup code used in recovery is deleted; the user gets a new one at the end of recovery.
- The Account Security Reset code is stored the same way.

## 6. Server: new Better Auth plugin

> **As built:** the extension stays client-only. The reference plugin is `accountSecurity(options)` plus `runAccountMaintenance(auth, options)` in `playground/server/account-security.ts`, used by the playground and the tests. Production servers (such as hono-startup) port it into their own auth config. Endpoints live under `/account-security/*` on the auth base path.

Original plan: add `ae/src/server/index.ts`, exported as `quasar-app-extension-better-auth-quasar/server`, providing `passkeyAccounts(options)` (a Better Auth plugin) and `runAccountMaintenance(auth)`.

### Options

```ts
passkeyAccounts({
  sendEmail: ({ to, template, data }) => Promise<void>,
  notifyReviewers?: (request) => Promise<void>,
  cancelSubscription?: (user, { at }: { at: "now" | Date }) => Promise<void>,   // app's billing (not handled by the extension)
  hasActiveSubscription?: (user) => Promise<boolean>,   // exempts from inactivity deletion
  reviewDelayDays?: 7,                                  // minimum wait before a team member can approve; developer sets it
  pendingSignupMinutes?: 60,
  resetCodeValidDays?: 7,
  deletionGraceDays?: 60,                               // after a failed recovery
  inactivity?: { deleteAfterDays: 730, warningDays: 30 } | false,   // default 2 years; false turns it off
  maxScheduledDeletionDays?: 365,                       // how far ahead users can pick a date
  freshSignInMinutes?: 5,                               // for backup code reset
  isReviewer?: (user) => boolean,                       // default: admin role
})
```

### Endpoints (under `/api/auth`)

| Method + path                                         | Auth                                                      | Does                                                                                                                                                                    |
| ----------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /passkey-accounts/sign-up/send-code`            | none                                                      | Email code (always 200; different email if account exists)                                                                                                              |
| `POST /passkey-accounts/sign-up/verify-code`          | none                                                      | Creates `pending` user, returns setup ticket (HttpOnly cookie)                                                                                                          |
| `POST /passkey-accounts/setup/backup-code`            | setup ticket or pending session                           | Only after 2 passkeys exist. Creates and returns the backup code once                                                                                                   |
| `POST /passkey-accounts/setup/finish`                 | setup ticket or pending session                           | Requires 2 passkeys + backup code. Sets `active`, creates session                                                                                                       |
| `POST /passkey-accounts/recovery/send-code`           | none                                                      | Email code (always 200)                                                                                                                                                 |
| `POST /passkey-accounts/recovery/verify-code`         | none                                                      | Returns recovery ticket                                                                                                                                                 |
| `POST /passkey-accounts/recovery/submit-backup-code`  | recovery ticket                                           | Checks and deletes the code, creates request, emails user + reviewers                                                                                                   |
| `POST /passkey-accounts/recovery/redeem-reset-code`   | none (email + reset code; rate-limited)                   | Deletes passkeys, sessions and backup code; issues a setup ticket                                                                                                       |
| `POST /passkey-accounts/recovery/give-up`             | recovery ticket                                           | `deletion_scheduled`, reason `recovery_failed`                                                                                                                          |
| `POST /passkey-accounts/recovery/delete-account`      | recovery ticket                                           | `cancelSubscription(now)`, then delete                                                                                                                                  |
| `POST /passkey-accounts/recovery/cancel-subscription` | recovery ticket                                           | `cancelSubscription(now)`                                                                                                                                               |
| `POST /passkey-accounts/backup-code/reset`            | fresh session                                             | New code, old one deleted                                                                                                                                               |
| `POST /passkey-accounts/deletion/schedule`            | fresh session                                             | `{ at: "now" \| date }`, reason `user_requested`, cancels subscription at that time                                                                                     |
| `POST /passkey-accounts/deletion/cancel`              | session                                                   | Clears a `user_requested` schedule                                                                                                                                      |
| `POST /passkey-accounts/change-email/start`           | session + passkey assertion in the same request (step-up) | Verifies a fresh WebAuthn assertion for this user, stores a 10-minute change ticket, emails a 6-digit code to the new address (same response whether or not it's taken) |
| `POST /passkey-accounts/change-email/verify`          | session + change ticket                                   | Checks the code, updates the email (refuses if now taken), notifies the old address                                                                                     |
| `GET /passkey-accounts/admin/requests`                | reviewer                                                  | List with evidence                                                                                                                                                      |
| `POST /passkey-accounts/admin/requests/:id/approve`   | reviewer                                                  | Refused before `reviewableAt`. Emails reset code                                                                                                                        |
| `POST /passkey-accounts/admin/requests/:id/deny`      | reviewer                                                  | Schedules deletion, emails user                                                                                                                                         |
| `POST /passkey-accounts/admin/users/:id/reset`        | reviewer                                                  | For existing users with no passkey or support cases: deletes passkeys, sets `recovery_approved`, emails the reset code and link. Logged with the reviewer's id          |
| `POST /passkey-accounts/passkeys/replace`             | fresh session                                             | Removes a passkey only together with a just-created replacement, so the count never drops below 2                                                                       |

### Changes to existing plugins and settings

- **passkey()**: `registration: { requireSession: false, resolveUser }`. `resolveUser` reads the setup ticket (sent as the plugin's `context`) and returns the pending user. This is `@better-auth/passkey` 1.7.30's built-in passkey-first registration, so no fork. Social pending users get a setup-only session, so the default path works for them.
- **emailOTP()**: kept for the sign-up and recovery email-proof steps only. Its built-in `changeEmail` endpoint is blocked because it doesn't require a passkey; the new `change-email/start` and `verify` endpoints reuse emailOTP's code generation and sending.
- **magicLink()**: removed.
- **Social providers**: kept for **sign-up only**. New users from a provider are created as `pending` (via `databaseHooks.user.create.before`) and land on the passkey setup steps. A hook on the OAuth callback refuses to create a session for an existing account that isn't `pending` (error `USE_PASSKEY_TO_SIGN_IN`: "You already have an account. Sign in with your passkey."), and account linking from a provider to an existing account is turned off. Without this, Google would be a back door around passkeys and recovery.

### Hooks (in the plugin)

- **Block the old sign-in endpoints**: `/sign-in/email-otp`, `/sign-in/magic-link`, `/magic-link/verify`, and `send-verification-otp` with `type: "sign-in"`. Required: hiding the buttons alone would leave passcode sign-in open through the API.
- **Pending sessions are setup-only**: for a `pending` user, every endpoint except get-session, passkey registration, setup and sign-out returns `ACCOUNT_SETUP_INCOMPLETE`. Apps' own APIs must also check `user.accountStatus === "active"` (documented, and the store exposes `isSetupComplete`).
- `/passkey/delete-passkey`: refuse if fewer than 2 passkeys would remain (the account page uses `passkeys/replace` instead).
- **On every successful sign-in**: set `lastSignInAt`; cancel open recovery requests and `recovery_failed`/`inactive` deletions; email the user if something was cancelled.
- `user.deleteUser.beforeDelete`: `cancelSubscription(now)`.

## 7. Background jobs

Better Auth has no scheduler, so the plugin exports `runAccountMaintenance(auth)`. Apps run it from cron every 15 minutes (node-cron, systemd timer, Cloudflare Cron Trigger, etc.). Each task is idempotent.

1. Delete `pending` email sign-ups past `signupExpiresAt`.
2. Requests that just passed `reviewableAt`: `notifyReviewers`.
3. Approved requests past `resetCodeExpiresAt`: `expired`, schedule deletion (`recovery_failed`), email user.
4. Inactivity (when enabled): active users with `lastSignInAt` older than `deleteAfterDays` **and** `hasActiveSubscription` false move to `deletion_scheduled` (`inactive`, `deleteAfter` = now + `warningDays`) and get "We haven't seen you since {date}. Sign in before {deleteAfter} to keep your account."
5. Reminder emails 30, 7 and 1 day before any `deleteAfter`.
6. Past `deleteAfter`: `cancelSubscription(now)` (no-op if already cancelled), delete the user, email "Your account was deleted".

The playground server runs it on a `setInterval`.

## 8. Changes mapped to files

| File                                                                                                                                                                         | Change                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ae/src/runtime/client.ts`                                                                                                                                                   | Drop `magicLinkClient`; add a `passkeyAccountsClient` plugin                                                                                                                                                                                                                                            |
| `ae/src/runtime/options.ts`                                                                                                                                                  | Remove `signInMethods.magicLink` and the `passkey` toggle; keep `socialProviders` (used on the create account screen only); add `routes.recovery`                                                                                                                                                       |
| `ae/src/runtime/store.ts`                                                                                                                                                    | Remove `sendSignInCode`, `signInWithCode`, `sendSignInLink`. Add sign-up, setup, recovery, `resetBackupCode`, `scheduleDeletion`, `cancelDeletion`, `isSetupComplete`                                                                                                                                   |
| `ae/src/runtime/components/use-sign-in-flow.ts`                                                                                                                              | New steps: `sign-in`, `sign-up`, `verify-email`, `create-passkey`, `name-passkey`, `create-backup-key`, `name-backup-key`, `backup-code`, `recovery-email`, `recovery-backup-code`, `recovery-submitted`, `reset-code`, `recovery-failed`. Step kept in `sessionStorage` so a refresh mid-setup resumes |
| `ae/src/runtime/guards.ts`                                                                                                                                                   | Signed-in `pending` users are sent to the setup steps from any page                                                                                                                                                                                                                                     |
| `BetterAuthLogin.vue`                                                                                                                                                        | Render the new screens                                                                                                                                                                                                                                                                                  |
| `SignInScreen.vue`                                                                                                                                                           | Sign-in: passkey button + Lost link only. Sign-up: email + social buttons                                                                                                                                                                                                                               |
| `PasscodeScreen.vue`                                                                                                                                                         | Becomes `VerifyEmailScreen.vue`; no "email me a link"                                                                                                                                                                                                                                                   |
| `ChooseMethodScreen.vue`, `LinkSentScreen.vue`                                                                                                                               | Deleted                                                                                                                                                                                                                                                                                                 |
| `PasskeySetupScreen.vue`                                                                                                                                                     | Create passkey / backup key, no Skip                                                                                                                                                                                                                                                                    |
| new `PasskeyNameScreen.vue`, `BackupCodeScreen.vue`, `RecoveryBackupCodeScreen.vue`, `RecoverySubmittedScreen.vue`, `ResetCodeScreen.vue`, `RecoveryFailedScreen.vue`        | On `AuthView.vue`                                                                                                                                                                                                                                                                                       |
| `AccountPasskeys.vue`                                                                                                                                                        | Minimum of 2: removing below 2 opens the create-a-replacement warning; copy                                                                                                                                                                                                                             |
| new `AccountBackupCode.vue`                                                                                                                                                  | Reset backup code; in `BetterAuthAccount.vue`                                                                                                                                                                                                                                                           |
| `AccountEmail.vue`                                                                                                                                                           | Change email: passkey step-up first, then new email + code sent to it                                                                                                                                                                                                                                   |
| `AccountActions.vue` (delete)                                                                                                                                                | Delete now / on a date, cancel scheduled deletion                                                                                                                                                                                                                                                       |
| new `RecoveryReviewQueue.vue`                                                                                                                                                | Admin component; used in `playground/src/pages/index/admin.vue`                                                                                                                                                                                                                                         |
| `messages.ts`, `errors.ts`                                                                                                                                                   | New copy and codes (`BACKUP_CODE_INVALID`, `RESET_CODE_EXPIRED`, `SETUP_EXPIRED`, `ACCOUNT_SETUP_INCOMPLETE`, `PASSKEY_MINIMUM`, `SESSION_NOT_FRESH` reuse); passcode sign-in and magic-link messages removed                                                                                           |
| `playground/server/account-security.ts` (as built; was `ae/src/server/*`)                                                                                                    | Reference plugin and maintenance job                                                                                                                                                                                                                                                                    |
| `playground/server/index.ts`                                                                                                                                                 | Use the plugin, remove magicLink, run maintenance                                                                                                                                                                                                                                                       |
| `playground/src/components/examples/CustomSignIn.vue`, `themes/CrumbSignIn.vue` (and the other theme examples, checked)                                                      | Remove passcode sign-in; rebuild on the new steps                                                                                                                                                                                                                                                       |
| `authentication-flow.md`, `README.md`, `docs/*.md` (getting-started, server-setup, security, components, building-blocks, customizing, options, store, ssr, troubleshooting) | Rewrite for passkey-only                                                                                                                                                                                                                                                                                |
| `tests/unit/options.test.ts`, `tests/e2e/*`                                                                                                                                  | Replace passcode tests with sign-up (email and social mocked), sign-in, recovery, failure, backup code reset, deletion scheduling and job tests. Playwright virtual authenticators via CDP, two of them for the backup key                                                                              |

## 9. Implementation order

Each step is one reviewable PR.

1. Server plugin skeleton, schema, hooks that block passcode and link sign-in; playground server switched over.
2. Email sign-up endpoints, passkey-first registration via `resolveUser`, backup code hashing.
3. Client store, step machine and sign-up screens; e2e with two virtual authenticators.
4. Sign-in screen; social sign-up into the setup steps, social sign-in to existing accounts blocked; pending-session restrictions and guard.
5. Recovery endpoints, screens, emails; admin review endpoints and queue.
6. Failure options, `cancelSubscription`, user-scheduled deletion, `runAccountMaintenance` (inactivity, reminders, deletion) with fake-clock tests.
7. Account page: passkey minimum, backup code reset, delete on a date.
8. Remove dead code and passcode examples from the playground, rewrite docs, changelog, release 0.2.0 (breaking).

## 10. Decisions so far (10 Dec 2026)

- Backup code = one random code the user writes down. Backup key = a second FIDO passkey / security key.
- 6-digit email code before the first passkey: yes.
- Changing email needs both a passkey check and a 6-digit code sent to the new address.
- Inactivity deletion skips paying subscribers, unless the user asks to cancel and delete; the user can pick when.
- Social providers stay for sign-up only (skipping the email code). The sign-in screen has only "Sign in with a passkey" and "Lost your passkeys?".
- Recovery review delay: at least 7 days by default, configurable by the developer.
- Inactive accounts are deleted after 2 years by default (subscribers exempt).
- Passkey-only is the only mode; passcode sign-in is removed everywhere, including the playground.
- Deletion grace period and inactivity period are configurable.
- Billing is out of scope: the extension only calls `cancelSubscription` and `hasActiveSubscription` hooks the app provides.
- Existing users with no passkey get in only after a team member resets the account; the emailed reset code (or its button) then takes them straight to passkey setup.
- Removing a passkey that would leave fewer than two warns immediately; it is only removed once a replacement is created.

## 11. Remaining open questions

1. **Social sign-up still requires the passkey + backup key + backup code**, as planned? (Assumed yes, so every account has the same recovery path.)
2. **Delete-now on the failure screen** only needs email proof. Allow (with a confirmation email and a 7-day soft delete), or require the review wait first?
3. **Who reviews, and what do they check?** The plan shows request time, IP and user agent. Anything else, such as billing details?

## 12. Security notes

- **Email account takeover is the main risk.** Email code + backup code + a review wait of at least 7 days (by default) + human review, plus the "sign in to cancel" email, gives the real owner time to react.
- **Social providers can't sign in to existing accounts**, so a hijacked Google account can't bypass passkeys or recovery.
- **No account enumeration.** Every email-entry step answers the same way; differences appear only inside the email.
- **Rate limits** on new endpoints (`rateLimit.customRules`): 3 email codes / 10 min / email, 5 backup-code attempts per ticket, 5 reset-code attempts per request, then fail.
- **Codes**: backup code and reset code are random, shown once, stored as keyed one-way hashes, single use.
- **Fresh sign-in** (passkey within 5 minutes) for backup code reset, deletion scheduling and passkey removal. **Changing email needs a passkey check in the same request**, not just a recent session, because the email is the recovery channel: a stolen session cookie alone must not be able to redirect recovery emails.
- **Pending users** can't call anything except setup endpoints; apps must check `accountStatus` on their own APIs.
- **Backup key on the same synced keychain** (iCloud, Google Password Manager) protects less than a separate security key; the copy recommends a security key, and `excludeCredentials` already blocks registering twice on one authenticator.
- **Reviewers** need the admin role; approvals before `reviewableAt` are refused server-side and logged.
