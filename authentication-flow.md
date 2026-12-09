- # Authentication & Account Management Flow

  This document describes the email-first authentication system that uses one-time passcodes for verification and optional passkeys for faster subsequent sign-ins. Sign-in and account creation are handled through separate forms.

  ## Sign-in Screen

  - Email field
  - Button: Continue with passkey
  - Button: Continue with Google (or other connected providers)
  - Link: Need an account? Sign up

  ## Account Creation Screen

  - Email field
  - Button: Create account
  - Link: Already have an account? Sign in

  ## After Email Submission

  The user enters their email and taps Continue.
  The app emails a one-time passcode and displays the verification screen.

  ### Passcode Entry Screen

  **Title:** Enter your passcode
  **Body:** We sent a passcode to your email.
  **Shown email:** [user@example.com](mailto:user@example.com)

  - Passcode field
  - Button: Continue
  - Button: Resend passcode
  - Link: Back

  **Error state (incorrect code):**
  The passcode you entered is incorrect. Please try again or request a new one.

  ## After Successful Passcode Verification

  If this is a new account or the user does not yet have a passkey, the app prompts them to set one up.

  ### Passkey Setup Screen

  **Title:** Set up a passkey
  **Body:** Use a passkey for faster, more secure sign-ins next time. Biometric data stays only on your device and is never sent to us.

  - Button: Create passkey
  - Button: Skip for now

  If the user skips, they are taken to the Account page.

  ## Returning User With an Existing Passkey

  **Title:** Choose how to sign in
  **Body:** Select a method

  - Button: Use passcode
  - Button: Use passkey
  - Link: Back

  If the user has no passkey (or chooses passcode), the standard passcode entry flow is used.

  ## Account Page

  The Account page is available after successful authentication. It displays the user's primary email address along with verification status, followed by the available actions.

  ### Primary Email Address

  **Primary email address**
  This email address will be used to contact you if necessary.

  **Verified**
  This email address has been verified.

  Available actions:

  - Change email address
  - Add, remove, or rename passkeys
  - Download a copy of your data (GDPR)
  - Sign out
  - Delete the account

  ### Change Email Address

  **Title:** Change email address
  **Body:** Enter the new email address you want to use for this account. We’ll send a verification passcode to confirm it.

  - New email field
  - Button: Send verification code
  - Link: Cancel

  After the user submits the new email, a one-time passcode is sent to that address and the standard passcode entry screen is shown.

  On success, the account email is updated.
  On failure, the user sees the incorrect-passcode message and can retry or resend.

  ### Download Your Data (GDPR)

  **Title:** Download your data
  **Body:** We’ll prepare a copy of the personal data associated with your account. The download will be available shortly.

  - Button: Request download
  - Link: Cancel

  ### Delete Account

  **Title:** Delete account
  **Body:** This will permanently remove your account and all associated data. This cannot be undone.

  - Button: Yes, delete account
  - Link: Cancel

  ## Additional Notes

  - Signing out and signing back in without a passkey always triggers the email passcode flow.
  - Passkeys are optional and can be managed at any time from the Account page.
  - All verification steps use the same passcode entry interface for consistency.
