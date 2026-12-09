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

/** Some server errors carry only a message. These map them to codes. */
const codesByServerMessage: Record<string, string> = {
  "email is the same": "EMAIL_IS_THE_SAME",
  "email already in use": "EMAIL_ALREADY_IN_USE"
};

interface RawError {
  code?: unknown;
  message?: unknown;
  status?: unknown;
}

/**
 * Turns anything that went wrong (a Better Auth error, a network failure,
 * an exception) into a code and a message a user can act on.
 * Raw server messages are never shown, so internals don't leak to users.
 */
export function toAuthError(
  raw: unknown,
  messages: Partial<Record<string, string>> = {}
): AuthError {
  const code = findCode(raw);
  const message =
    messages[code] ??
    defaultMessages[code] ??
    messages.UNKNOWN_ERROR ??
    defaultMessages.UNKNOWN_ERROR!;

  if (code === "UNKNOWN_ERROR" && import.meta.env?.DEV) {
    console.warn(
      "[better-auth-quasar] Unrecognized error. Add a message for it with the `messages` option.",
      raw
    );
  }

  return { code, message };
}

function findCode(raw: unknown): string {
  // fetch() rejects with a TypeError when the network is down or CORS blocks the request
  if (raw instanceof TypeError) return "NETWORK_ERROR";
  if (!raw || typeof raw !== "object") return "UNKNOWN_ERROR";

  const { code, message, status } = raw as RawError;

  if (typeof code === "string" && code.length > 0) {
    const normalized = code.toUpperCase();
    if (normalized in defaultMessages) return normalized;
  }
  if (typeof message === "string") {
    const fromMessage = codesByServerMessage[message.trim().toLowerCase()];
    if (fromMessage) return fromMessage;
  }
  if (status === 0) return "NETWORK_ERROR";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 429) return "TOO_MANY_REQUESTS";
  if (typeof status === "number" && status >= 500) return "SERVER_ERROR";
  if (typeof code === "string" && code.length > 0) return code.toUpperCase();

  return "UNKNOWN_ERROR";
}
