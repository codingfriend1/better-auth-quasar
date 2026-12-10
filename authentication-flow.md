- # Authentication & Account Management Flow

  Users sign in only with passkeys. Every account has two: a passkey on the user's device and a backup key (ideally a FIDO security key). Email codes only verify an email address, or carry a reset code from support; they never sign in to an active account.

  ## Sign-in Screen

  **Title:** Sign in
  **Body:** Use your passkey or your security key.

  - Button: Sign in with a passkey
  - Link: Lost your passkeys?
  - Link: New here? Create an account

  There is no email field and no social button. Social sign-in can't be used to enter an existing account.

  ## Account Creation

  The account isn't usable until every step is done. If the user stops part way, they pick up where they left off the next time they verify their email. Unfinished sign-ups are removed after an hour.

  1. **Create your account.** Email field, Continue. Or Continue with Google, Microsoft, Apple or GitHub, which skips step 2.
  2. **Check your email.** Enter the 6-digit code. Resend code, Use a different email. If the email already has an account, the email says so instead of containing a code.
  3. **Create your passkey.** The device asks for face, fingerprint or screen lock.
  4. **Name this passkey.** For example "MacBook".
  5. **Add your backup key.** A security key such as a YubiKey, or another phone or computer.
  6. **Name your backup key.** For example "YubiKey on keyring". The account is now active.

  ## Lost Your Passkeys?

  There is no self-service recovery. The screen sends the user to the support team.

  **Title:** Lost your passkeys?
  **Body:** Our support team can help you get back in. Email us at support@example.com from the address on your account.

  1. Tell us you lost your passkey and your backup key.
  2. If you think someone else has one of them, say so. We'll remove all your passkeys right away.
  3. For your security, we review every request by hand, and there is a waiting period of several days.
  4. Once approved, we'll email you a reset code to set up new passkeys.

  - Button: Email support (opens the user's email app)
  - Button: I have a reset code
  - Link: Back to sign in

  ### What support does

  1. **Remove passkeys.** Right away, for example when a security key was stolen. Every passkey is removed, every session is signed out, and the user is emailed. The account is now locked.
  2. **Send reset code.** Only after a waiting period (7 days by default, developer configurable). The user can sign in with emailed codes for 7 days and gets the first one, with a link that fills it in.
  3. **Delete account.** If the review fails, only after a longer wait (60 days by default). The subscription is ended first.

  ### I have a reset code

  1. **Set up new passkeys.** Email field, Continue.
  2. **Enter your reset code.** The 6-digit code from support's email, with Resend code if it expired.
  3. The user creates and names a new passkey and backup key, as in account creation.

  Existing accounts with no passkey are locked with no wait, so support can send them a reset code straight away.

  ## Inactive Accounts

  Accounts with no sign-in for 2 years (developer configurable) are deleted, after a warning email 30 days before. Accounts with an active subscription are never deleted for inactivity unless the user asks.

  ## Account Page

  Sensitive actions ask the user to confirm with a passkey if they haven't signed in within the last 10 minutes.

  ### Primary Email Address

  **Change email address:** confirm with a passkey, enter the new email, then enter the 6-digit code sent to the new address.

  ### Passkeys

  Add, rename and remove passkeys. The account always keeps at least two. Removing one of the last two asks the user to create a new one first; if they don't, nothing is removed.

  ### Your Data

  - Download your data (GDPR)
  - Sign out
  - Delete account: now, or on a chosen date. While a deletion is scheduled, a banner shows the date and a "Keep my account" button.
