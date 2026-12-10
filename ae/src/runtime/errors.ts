import { defaultMessages } from "./messages";

/** An error that is safe and helpful to show to a user. */
export interface AuthError {
  /** Stable code to branch on, e.g. "INVALID_OTP". */
  code: string;
  /** Plain-language message for the user. */
  message: string;
}

/** Every store action returns this shape instead of throwing. */
export type AuthResult<T = void> =
  | { data: T; error: null }
  | { data: null; error: AuthError };

/**
 * Whose words users see when something goes wrong:
 * "client" shows this extension's messages, "server" shows the text your server sent.
 */
export type ErrorMessageSource = "client" | "server";

export interface ErrorTextOptions {
  /** The app's own messages, by code. These always win. */
  messages?: Partial<Record<string, string>>;
  /** Default: "client". */
  errorMessages?: ErrorMessageSource;
}

/** Some server errors carry only a message. These map them to codes. */
const codesByServerMessage: Record<string, string> = {
  "email is the same": "EMAIL_IS_THE_SAME",
  "email already in use": "EMAIL_ALREADY_IN_USE"
};

/** Codes from servers that mean the same as one of ours, e.g. Hono Kit's problem codes. */
const codeAliases: Record<string, string> = {
  RATE_LIMITED: "TOO_MANY_REQUESTS",
  UNAVAILABLE: "SERVER_ERROR",
  // Better Auth's captcha() plugin
  MISSING_RESPONSE: "CAPTCHA_FAILED",
  VERIFICATION_FAILED: "CAPTCHA_FAILED"
};

/**
 * Errors raised in the browser, not by the server (passkey prompts, WebAuthn).
 * Their built-in text is terse, so they always use our messages.
 */
const browserCodes = new Set([
  "AUTH_CANCELLED",
  "REGISTRATION_CANCELLED",
  "PASSKEYS_NOT_SUPPORTED",
  "CAPTCHA_UNAVAILABLE"
]);

/**
 * The fields we read from an error. Two shapes are understood:
 * - Better Auth: `{ code: "INVALID_OTP", message: "Invalid OTP", status: 400 }`
 * - RFC 9457 Problem Details, as sent by Hono Kit / Hono Startup:
 *   `{ type, title, status: 400, detail: "Invalid OTP", code: "invalid-otp", errors?: [{ field, message }] }`
 */
interface RawError {
  code?: unknown;
  message?: unknown;
  detail?: unknown;
  title?: unknown;
  status?: unknown;
  errors?: unknown;
}

/**
 * Turns anything that went wrong (a Better Auth error, a Problem Details response,
 * a network failure, an exception) into a code and a message a user can act on.
 * By default raw server text is never shown, so internals don't leak to users.
 * With `errorMessages: "server"`, the server's text is shown when it sent one.
 */
export function toAuthError(
  raw: unknown,
  { messages = {}, errorMessages = "client" }: ErrorTextOptions = {}
): AuthError {
  const code = findCode(raw);
  const fromServer =
    errorMessages === "server" && !isBrowserCode(code)
      ? serverText(raw)
      : undefined;
  const message =
    messages[code] ??
    fromServer ??
    defaultMessages[code] ??
    messages.UNKNOWN_ERROR ??
    defaultMessages.UNKNOWN_ERROR!;

  if (code === "UNKNOWN_ERROR" && !fromServer && import.meta.env?.DEV) {
    console.warn(
      "[better-auth-quasar] Unrecognized error. Add a message for it with the `messages` option.",
      raw
    );
  }

  return { code, message };
}

function isBrowserCode(code: string): boolean {
  // WebAuthn errors from the browser all start with ERROR_, e.g. ERROR_CEREMONY_ABORTED
  return browserCodes.has(code) || code.startsWith("ERROR_");
}

/** "invalid-otp", "invalid otp" and "INVALID_OTP" are all INVALID_OTP. */
function normalizeCode(code: string): string {
  const normalized = code
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  return codeAliases[normalized] ?? normalized;
}

function findCode(raw: unknown): string {
  // fetch() rejects with a TypeError when the network is down or CORS blocks the request
  if (raw instanceof TypeError) return "NETWORK_ERROR";
  if (!raw || typeof raw !== "object") return "UNKNOWN_ERROR";

  const { code, status } = raw as RawError;
  const normalized =
    typeof code === "string" && code.trim() ? normalizeCode(code) : undefined;

  if (normalized && normalized in defaultMessages) return normalized;

  const text = serverText(raw);
  if (text) {
    const fromMessage = codesByServerMessage[text.trim().toLowerCase()];
    if (fromMessage) return fromMessage;
  }
  if (status === 0) return "NETWORK_ERROR";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 422) return "VALIDATION_ERROR";
  if (status === 429) return "TOO_MANY_REQUESTS";
  if (typeof status === "number" && status >= 500) return "SERVER_ERROR";
  if (normalized) return normalized;

  return "UNKNOWN_ERROR";
}

/**
 * The text the server sent, if any: the first field error, then Problem Details' `detail`,
 * then Better Auth's `message`, then Problem Details' `title`.
 */
function serverText(raw: unknown): string | undefined {
  if (!raw || typeof raw !== "object" || raw instanceof Error) return undefined;
  const { errors, detail, message, title } = raw as RawError;
  const firstFieldError =
    Array.isArray(errors) && errors[0] && typeof errors[0] === "object"
      ? (errors[0] as { message?: unknown }).message
      : undefined;
  for (const text of [firstFieldError, detail, message, title]) {
    if (typeof text === "string" && text.trim()) return text.trim();
  }
  return undefined;
}
