- # Authentication & Account Management Flow

  Users sign in only with passkeys. Every account has two: a passkey on the user's device and a backup key (ideally a FIDO security key). Each account also has one backup code the user writes down. Email codes are used only to verify an email address, never to sign in.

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
  6. **Name your backup key.** For example "YubiKey on keyring".
  7. **Write down your backup code.** Shown once, with Copy, Download and Print. The user ticks "I have written down my backup code" and taps Finish. The server stores only a keyed hash.

  ## Lost Your Passkeys? (Account Recovery)

  1. **Recover your account.** Email field. The server emails a 6-digit code.
  2. **Check your email.** Enter the code.
  3. **Enter your backup code.** Or "I don't have my backup code", which goes to the failure options.
  4. **Request received.** A team member reviews the request. This takes at least 7 days (developer configurable). The user can still sign in with a passkey they find in the meantime, which cancels the request.
  5. A team member approves the request on the review page. The server removes the old passkeys and backup code and emails an **Account Security Reset code** with a button that opens the right screen.
  6. **Enter your Account Security Reset code.** The user then creates and names a new passkey and backup key and writes down a new backup code, as in account creation.

  Existing accounts with no passkey use the same reset code: a team member chooses "Reset passkeys and send code" on the review page, and the emailed code alone lets the user set up new passkeys.

  ### If Recovery Fails

  When the backup code is missing or wrong, or a team member denies the request, the user chooses:

  - Delete my account now
  - Cancel my subscription (the account stays until the deletion date)
  - Do nothing: the account is deleted automatically after a grace period (60 days by default, developer configurable). Signing in with a passkey before then keeps the account.

  ## Inactive Accounts

  Accounts with no sign-in for 2 years (developer configurable) are deleted, after a warning email 30 days before. Accounts with an active subscription are never deleted for inactivity unless the user asks.

  ## Account Page

  Sensitive actions ask the user to confirm with a passkey if they haven't signed in within the last 10 minutes.

  ### Primary Email Address

  **Change email address:** confirm with a passkey, enter the new email, then enter the 6-digit code sent to the new address.

  ### Passkeys

  Add, rename and remove passkeys. The account always keeps at least two. Removing one of the last two asks the user to create a new one first; if they don't, nothing is removed.

  ### Backup Code

  Shows when the backup code was created. "Create a new backup code" asks for a passkey, shows the new code once, and the old one stops working.

  ### Your Data

  - Download your data (GDPR)
  - Sign out
  - Delete account: now, or on a chosen date. While a deletion is scheduled, a banner shows the date and a "Keep my account" button.
