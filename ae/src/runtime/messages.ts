/**
 * Every word the extension shows to users, in one place.
 * Error messages are keyed by error code (from Better Auth, its plugins, or this extension).
 * Interface text is keyed by screen, e.g. "signIn.title".
 * Apps can replace any of them with the `messages` option, which also makes translation easy.
 * Text in {braces} is filled in, e.g. {email}.
 */
export const defaultMessages: Record<string, string> = {
  // Emailed codes
  INVALID_OTP:
    "The code you entered is incorrect. Please try again or request a new one.",
  OTP_EXPIRED: "This code has expired. Please request a new one.",
  TOO_MANY_ATTEMPTS: "Too many incorrect attempts. Please request a new code.",

  // Email
  INVALID_EMAIL: "Please enter a valid email address, like name@example.com.",
  EMAIL_IS_THE_SAME: "That is already your email address.",
  EMAIL_ALREADY_IN_USE:
    "That email address is already used by another account.",

  // Passkeys
  AUTH_CANCELLED:
    "Passkey sign-in was cancelled. Try again, or choose Lost your passkeys? if you can't use them anymore.",
  ERROR_CEREMONY_ABORTED:
    "That was cancelled. You can try again whenever you're ready.",
  REGISTRATION_CANCELLED:
    "Passkey setup was cancelled. You can try again whenever you're ready.",
  ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED:
    "That device already has a passkey for this account. Use a security key or a different device.",
  PREVIOUSLY_REGISTERED:
    "That device already has a passkey for this account. Use a security key or a different device.",
  AUTHENTICATION_FAILED:
    "We couldn't verify that passkey. Please try again, or choose Lost your passkeys?",
  PASSKEY_NOT_FOUND:
    "That passkey isn't registered with any account. Try another, or choose Lost your passkeys?",
  PASSKEYS_NOT_SUPPORTED:
    "This browser can't use passkeys. Please use an up-to-date browser such as Safari, Chrome, Edge or Firefox.",
  PASSKEY_MINIMUM:
    "Your account needs two passkeys. Create a new one before removing this one.",
  PASSKEYS_REQUIRED: "Please create both passkeys first.",

  // Sign-up and recovery
  ACCOUNT_SETUP_INCOMPLETE:
    "Please finish setting up your passkeys and backup code first.",
  BACKUP_CODE_REQUIRED: "Please create your backup code first.",
  BACKUP_CODE_INVALID:
    "That backup code doesn't match. Check it and try again.",
  RESET_CODE_INVALID:
    "That reset code doesn't match. Check the email and try again.",
  RESET_CODE_EXPIRED:
    "This reset code has expired or was tried too many times. Please start account recovery again.",
  USE_PASSKEY_TO_SIGN_IN:
    "You already have an account. Sign in with your passkey.",
  INVALID_DELETION_DATE: "Please choose a date in the future.",
  REVIEW_TOO_EARLY: "This request can't be reviewed yet.",
  REQUEST_NOT_FOUND: "This request was already handled.",
  USER_NOT_FOUND: "No account was found for that email address.",

  // Session
  SESSION_NOT_FRESH:
    "For your security, please confirm with your passkey before making this change.",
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
  ACCOUNT_NOT_LINKED: "You already have an account. Sign in with your passkey.",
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
    "That was cancelled. You can try again or use your email instead.",
  EMAIL_NOT_FOUND:
    "That provider didn't share your email address. Please create your account with your email instead.",
  UNABLE_TO_LINK_ACCOUNT:
    "You already have an account. Sign in with your passkey.",
  SIGNUP_DISABLED: "No account was found. New sign-ups aren't open right now.",

  // ── Interface text ───────────────────────────────────────────────────────

  "common.back": "Back",
  "common.cancel": "Cancel",
  "common.continue": "Continue",
  "common.email": "Email",
  "common.or": "or",
  "common.copy": "Copy",
  "common.copied": "Copied.",
  "common.download": "Download",
  "common.print": "Print",
  "common.step": "Step {step} of {total}",

  "signIn.title": "Sign in",
  "signIn.body": "Use your passkey or your security key.",
  "signIn.withPasskey": "Sign in with a passkey",
  "signIn.lostPasskeys": "Lost your passkeys?",
  "signIn.toSignUp": "New here?",
  "signIn.toSignUpLink": "Create an account",

  "signUp.title": "Create your account",
  "signUp.body":
    "You'll set up a passkey on this device and a backup security key. No passwords.",
  "signUp.submit": "Continue",
  "signUp.withProvider": "Continue with {provider}",
  "signUp.toSignIn": "Already have an account?",
  "signUp.toSignInLink": "Sign in",

  "passcode.title": "Check your email",
  "passcode.body":
    "We sent a {length}-digit code to your email. Enter it to continue.",
  "passcode.label": "Code",
  "passcode.submit": "Continue",
  "passcode.resend": "Resend code",
  "passcode.resendIn": "Resend in {seconds}s",
  "passcode.resent": "We sent a new code.",
  "passcode.changeEmail": "Use a different email",

  "passkeyCreate.title": "Create your passkey",
  "passkeyCreate.body":
    "Your device will ask for your face, fingerprint or screen lock. Biometric data stays on your device and is never sent to us.",
  "passkeyCreate.submit": "Create passkey",

  "backupKey.title": "Add your backup key",
  "backupKey.body":
    "If you lose this device, your backup key gets you back in. We recommend a FIDO security key such as a YubiKey. You can also use another phone or computer.",
  "backupKey.submit": "Add backup key",

  "passkeyName.title": "Name this passkey",
  "passkeyName.body":
    'Give it a name you\'ll recognize, like "MacBook" or "iPhone".',
  "passkeyName.backupTitle": "Name your backup key",
  "passkeyName.backupBody":
    'Give it a name you\'ll recognize, like "YubiKey on keyring".',
  "passkeyName.label": "Name",
  "passkeyName.defaultBackup": "Backup key",

  "backupCode.title": "Write down your backup code",
  "backupCode.body":
    "If you ever lose both your passkey and your backup key, you'll need this code to recover your account. Write it down and keep it somewhere safe. We can't show it again.",
  "backupCode.label": "Your backup code",
  "backupCode.confirm": "I have written down my backup code",
  "backupCode.finish": "Finish",
  "backupCode.fileName": "backup-code.txt",
  "backupCode.fileText":
    "Backup code for {email}\n\n{code}\n\nUse it only if you lose both your passkey and your backup key.",

  "recovery.title": "Recover your account",
  "recovery.body":
    "Enter your account email. We'll send a code to confirm it's you.",
  "recovery.haveResetCode": "I have an Account Security Reset code",
  "recovery.backToSignIn": "Back to sign in",

  "recoveryBackupCode.title": "Enter your backup code",
  "recoveryBackupCode.body":
    "Enter the backup code you wrote down when you created your account.",
  "recoveryBackupCode.label": "Backup code",
  "recoveryBackupCode.missing": "I don't have my backup code",

  "recoverySubmitted.title": "Request received",
  "recoverySubmitted.body":
    "For your security, a team member will review this request. This takes until at least {date}. We'll email {email} an Account Security Reset code once it's approved. If you find your passkey or backup key in the meantime, just sign in: that cancels this request.",
  "recoverySubmitted.done": "Done",

  "resetCode.title": "Enter your Account Security Reset code",
  "resetCode.body":
    "Enter the reset code from our email. Your old passkeys and backup code will be removed, and you'll set up new ones.",
  "resetCode.label": "Reset code",

  "recoveryFailed.title": "We couldn't recover your account",
  "recoveryFailed.body":
    "We weren't able to verify that this account is yours. You can choose what happens next.",
  "recoveryFailed.delete": "Delete my account now",
  "recoveryFailed.deleteConfirmTitle": "Delete your account?",
  "recoveryFailed.deleteConfirmBody":
    "This permanently removes your account and data, and ends your subscription. This can't be undone.",
  "recoveryFailed.deleteConfirm": "Yes, delete my account",
  "recoveryFailed.cancelSubscription": "Cancel my subscription",
  "recoveryFailed.wait": "Do nothing",
  "recoveryFailed.waitBody":
    "Your account will be deleted automatically on {date}. If you find your passkey or backup key before then, sign in to keep your account.",
  "recoveryFailed.subscriptionCancelled":
    "Your subscription was cancelled and you won't be charged again. Your account stays until {date}.",
  "recoveryFailed.deleted":
    "Your account and its data were deleted, and your subscription was ended.",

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
    "You sign in with a passkey and a backup key. Keep at least two.",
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
    "You won't be able to sign in with {name} anymore.",
  "account.removePasskeyConfirm": "Remove passkey",
  "account.replacePasskeyTitle": "Create a new passkey first",
  "account.replacePasskeyBody":
    "You need two passkeys to keep your account safe. Create a new one now, or {name} won't be removed.",
  "account.replacePasskeyConfirm": "Create new passkey",
  "account.keepPasskey": "Keep this passkey",
  "account.passkeyReplaced": "{name} was replaced with your new passkey.",
  "account.backupCodeHeading": "Backup code",
  "account.backupCodeBody":
    "Your backup code was created on {date}. You need it only if you lose both passkeys.",
  "account.backupCodeNew": "Create a new backup code",
  "account.backupCodeConfirmTitle": "Create a new backup code?",
  "account.backupCodeConfirmBody":
    "Your current backup code will stop working. Confirm with your passkey to continue.",
  "account.backupCodeDone":
    "Your new backup code is ready. The old one no longer works.",
  "account.confirmWithPasskey": "Confirm with passkey",
  "account.dataHeading": "Your data",
  "account.downloadData": "Download your data",
  "account.signOut": "Sign out",
  "account.deleteAccount": "Delete account",
  "account.deletionScheduled": "Your account will be deleted on {date}.",
  "account.cancelDeletion": "Keep my account",
  "account.deletionCancelled": "Your account will not be deleted.",

  "changeEmail.title": "Change email address",
  "changeEmail.confirmBody":
    "First, confirm it's you with your passkey or backup key.",
  "changeEmail.body":
    "Enter the new email address you want to use for this account. We'll send a code to confirm it.",
  "changeEmail.newEmail": "New email",
  "changeEmail.submit": "Send code",
  "changeEmail.done": "Your email address was changed to {email}.",

  "dataExport.title": "Download your data",
  "dataExport.body":
    "We'll prepare a copy of the personal data associated with your account. The download will be available shortly.",
  "dataExport.submit": "Request download",
  "dataExport.done":
    "Request received. We'll email you when your download is ready.",

  "deleteAccount.title": "Delete account",
  "deleteAccount.body":
    "This will permanently remove your account and all associated data, and end your subscription. You can delete it now or choose a date.",
  "deleteAccount.submit": "Delete now",
  "deleteAccount.onDate": "Delete on this date",
  "deleteAccount.dateLabel": "Date",

  "review.title": "Account recovery requests",
  "review.empty": "No open requests.",
  "review.requested": "Requested {date}",
  "review.reviewableFrom": "Can be reviewed from {date}",
  "review.approved": "Approved: reset code sent",
  "review.approve": "Approve",
  "review.deny": "Deny",
  "review.resetHeading": "Reset an account",
  "review.resetBody":
    "For an account that can't sign in at all, such as an older account with no passkey. Removes its passkeys and emails a reset code right away.",
  "review.resetSubmit": "Reset passkeys and send code",
  "review.resetDone": "A reset code was emailed to {email}."
};
