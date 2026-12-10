/**
 * Every word the extension shows to users, in one place.
 * Error messages are keyed by error code (from Better Auth, its plugins, or this extension).
 * Interface text is keyed by screen, e.g. "signIn.title".
 * Apps can replace any of them with the `messages` option, which also makes translation easy.
 * Text in {braces} is filled in, e.g. {email}.
 */
export const defaultMessages: Record<string, string> = {
  // Passcodes
  INVALID_OTP:
    "The passcode you entered is incorrect. Please try again or request a new one.",
  OTP_EXPIRED: "This passcode has expired. Please request a new one.",
  TOO_MANY_ATTEMPTS:
    "Too many incorrect attempts. Please request a new passcode.",

  // Email
  INVALID_EMAIL: "Please enter a valid email address, like name@example.com.",
  EMAIL_IS_THE_SAME: "That is already your email address.",
  EMAIL_ALREADY_IN_USE:
    "That email address is already used by another account.",

  // Magic links (arrive as ?error=... on the sign-in page)
  INVALID_TOKEN:
    "This sign-in link is invalid or has already been used. Please request a new one.",
  EXPIRED_TOKEN: "This sign-in link has expired. Please request a new one.",
  TOKEN_EXPIRED: "This sign-in link has expired. Please request a new one.",
  NEW_USER_SIGNUP_DISABLED: "No account was found for this email address.",

  // Passkeys
  AUTH_CANCELLED:
    "Passkey sign-in was cancelled. You can try again or use a passcode instead.",
  ERROR_CEREMONY_ABORTED:
    "Passkey setup was cancelled. You can try again whenever you are ready.",
  REGISTRATION_CANCELLED:
    "Passkey setup was cancelled. You can try again whenever you are ready.",
  ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED:
    "This device already has a passkey for your account.",
  PREVIOUSLY_REGISTERED: "This device already has a passkey for your account.",
  AUTHENTICATION_FAILED:
    "We couldn't verify that passkey. Please try again or use a passcode instead.",
  PASSKEY_NOT_FOUND:
    "That passkey isn't registered with this account. Please use a passcode instead.",
  PASSKEYS_NOT_SUPPORTED:
    "This browser doesn't support passkeys. Please use a passcode instead.",
  PASSKEY_REQUIRED:
    "Add a passkey before turning off email passcodes, so you can still sign in.",
  LAST_PASSKEY:
    "This is your only passkey, and email passcodes are turned off. Add another passkey first, or turn email passcodes back on.",
  USER_NOT_FOUND: "No account was found for that email address.",

  // Session
  SESSION_NOT_FRESH:
    "For your security, please sign in again before making this change.",
  SESSION_EXPIRED: "Your session has expired. Please sign in again.",
  UNAUTHORIZED: "Please sign in to continue.",
  FORBIDDEN: "You don't have permission to do that.",

  // General
  VALIDATION_ERROR: "Please check what you entered and try again.",
  TOO_MANY_REQUESTS: "Too many requests. Please wait a moment and try again.",
  NETWORK_ERROR:
    "We couldn't reach the server. Please check your connection and try again.",
  SERVER_ERROR:
    "Something went wrong on our end. Please try again in a moment.",
  DATA_EXPORT_UNAVAILABLE: "Downloading your data isn't available right now.",
  UNKNOWN_ERROR: "Something went wrong. Please try again.",

  UNKNOWN_PROVIDER: "That sign-in option isn't available.",
  PROVIDER_NOT_FOUND:
    "That sign-in option isn't set up yet. Please use another way to sign in.",
  ACCOUNT_NOT_LINKED:
    "This email already has an account. Sign in with your email first, then you can use this option.",
  OAUTH_CODE_VERIFICATION_FAILED:
    "Signing in with that provider didn't finish. Please try again.",
  STATE_MISMATCH:
    "Signing in with that provider didn't finish. Please try again.",
  STATE_NOT_FOUND:
    "Signing in with that provider didn't finish. Please try again.",
  NO_CODE: "Signing in with that provider didn't finish. Please try again.",
  INVALID_CALLBACK_REQUEST:
    "Signing in with that provider didn't finish. Please try again.",
  ACCESS_DENIED:
    "Sign-in was cancelled. You can try again or use your email instead.",
  EMAIL_NOT_FOUND:
    "That provider didn't share your email address. Please use your email to sign in instead.",
  UNABLE_TO_LINK_ACCOUNT:
    "We couldn't connect that sign-in option to your account. Please sign in with your email.",
  SIGNUP_DISABLED: "No account was found. New sign-ups aren't open right now.",

  // ── Interface text ───────────────────────────────────────────────────────

  "common.back": "Back",
  "common.cancel": "Cancel",
  "common.email": "Email",
  "common.or": "or",

  "signIn.title": "Sign in",
  "signIn.continue": "Continue",
  "signIn.withPasskey": "Continue with passkey",
  "signIn.withProvider": "Continue with {provider}",
  "signIn.toSignUp": "Need an account?",
  "signIn.toSignUpLink": "Sign up",

  "signUp.title": "Create your account",
  "signUp.submit": "Create account",
  "signUp.toSignIn": "Already have an account?",
  "signUp.toSignInLink": "Sign in",

  "chooseMethod.title": "Choose how to sign in",
  "chooseMethod.body": "Select a method",
  "chooseMethod.passkey": "Use passkey",
  "chooseMethod.passcode": "Use passcode",

  "passkeyOnly.title": "Sign in with your passkey",
  "passkeyOnly.body":
    "Email passcodes are turned off for this account, so it signs in with a passkey only.",
  "passkeyOnly.lostPasskeys": "Lost your passkeys?",

  "lostPasskeys.title": "Lost your passkeys?",
  "lostPasskeys.body":
    "Email our support team at {email} from your account's email address. Once we've confirmed it's you, we'll turn email passcodes back on so you can sign in and add a new passkey.",
  "lostPasskeys.bodyNoEmail":
    "Contact our support team from your account's email address. Once we've confirmed it's you, we'll turn email passcodes back on so you can sign in and add a new passkey.",
  "lostPasskeys.emailSupport": "Email support",
  "lostPasskeys.emailSubject": "I lost my passkeys",
  "lostPasskeys.emailBody":
    "Hello, I lost my passkeys and email passcodes are turned off for my account ({email}). Please help me get back in.",
  "lostPasskeys.sendCode": "Support turned passcodes back on: send me one",

  "passcode.title": "Enter your passcode",
  "passcode.body": "We sent a passcode to your email.",
  "passcode.label": "Passcode",
  "passcode.submit": "Continue",
  "passcode.resend": "Resend passcode",
  "passcode.resendIn": "Resend in {seconds}s",
  "passcode.resent": "We sent a new passcode.",
  "passcode.useLink": "Email me a sign-in link instead",
  "passcode.changeEmail": "Use a different email",

  "link.title": "Check your email",
  "link.body":
    "We sent a sign-in link to your email. Open it on this device to finish signing in.",
  "link.resend": "Resend link",
  "link.resent": "We sent a new link.",
  "link.usePasscode": "Enter a passcode instead",

  "passkeySetup.title": "Set up a passkey",
  "passkeySetup.body":
    "Use a passkey for faster, more secure sign-ins next time. Biometric data stays only on your device and is never sent to us.",
  "passkeySetup.create": "Create passkey",
  "passkeySetup.skip": "Skip for now",

  "account.title": "Account",
  "account.emailHeading": "Primary email address",
  "account.emailBody":
    "This email address will be used to contact you if necessary.",
  "account.verified": "Verified",
  "account.verifiedBody": "This email address has been verified.",
  "account.unverified": "Not verified",
  "account.changeEmail": "Change email address",
  "account.passkeysHeading": "Passkeys",
  "account.passkeysBody":
    "Sign in with your face, fingerprint, or device PIN instead of a passcode.",
  "account.passkeysEmpty": "You don't have any passkeys yet.",
  "account.addPasskey": "Add passkey",
  "account.passkeyAdded": "Passkey added.",
  "account.passkeyCreated": "Added {date}",
  "account.passkeyUnnamed": "Passkey",
  "account.renamePasskey": "Rename",
  "account.renamePasskeyTitle": "Rename passkey",
  "account.passkeyName": "Name",
  "account.save": "Save",
  "account.removePasskey": "Remove",
  "account.removePasskeyTitle": "Remove this passkey?",
  "account.removePasskeyBody":
    "You won't be able to sign in with {name} anymore. You can still sign in with a passcode.",
  "account.removePasskeyConfirm": "Remove passkey",
  "emailSignIn.heading": "Email passcodes",
  "emailSignIn.label": "Allow one-time passcodes sent to your email",
  "emailSignIn.bodyOn":
    "You can sign in with a passcode (or link) sent to your email. Turning this off makes your account safer: someone who gets into your email can't use it to sign in. But if you lose your passkeys, you'll have to email our support team to get back in.",
  "emailSignIn.bodyOff":
    "You sign in with a passkey only. Someone who gets into your email can't use it to sign in. If you lose your passkeys, email our support team to get back in.",
  "emailSignIn.offTitle": "Turn off email passcodes?",
  "emailSignIn.offBody":
    "You'll sign in with a passkey only. If you lose every passkey, you'll need to email our support team, and wait for them to confirm it's you, before you can get back in. Consider adding a second passkey, such as a security key, first.",
  "emailSignIn.offConfirm": "Turn off",
  "emailSignIn.turnedOff":
    "Email passcodes are off. You'll sign in with a passkey.",
  "emailSignIn.turnedOn": "Email passcodes are on.",

  "account.dataHeading": "Your data",
  "account.downloadData": "Download your data",
  "account.signOut": "Sign out",
  "account.deleteAccount": "Delete account",

  "changeEmail.title": "Change email address",
  "changeEmail.body":
    "Enter the new email address you want to use for this account. We'll send a verification passcode to confirm it.",
  "changeEmail.newEmail": "New email",
  "changeEmail.submit": "Send verification code",
  "changeEmail.done": "Your email address was changed to {email}.",

  "dataExport.title": "Download your data",
  "dataExport.body":
    "We'll prepare a copy of the personal data associated with your account. The download will be available shortly.",
  "dataExport.submit": "Request download",
  "dataExport.done":
    "Request received. We'll email you when your download is ready.",

  "deleteAccount.title": "Delete account",
  "deleteAccount.body":
    "This will permanently remove your account and all associated data. This cannot be undone.",
  "deleteAccount.submit": "Yes, delete account",
  "deleteAccount.signInAgain": "Sign in again"
};
