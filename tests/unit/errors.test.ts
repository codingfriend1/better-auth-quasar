import { describe, expect, it } from "vitest";

import { toAuthError } from "../../ae/src/runtime/errors";
import { defaultMessages } from "../../ae/src/runtime/messages";

describe("toAuthError", () => {
  it("uses the message for a known Better Auth code", () => {
    expect(toAuthError({ code: "INVALID_OTP", status: 400 })).toEqual({
      code: "INVALID_OTP",
      message: defaultMessages.INVALID_OTP
    });
  });

  it("matches codes in any letter case", () => {
    expect(toAuthError({ code: "otp_expired" }).code).toBe("OTP_EXPIRED");
  });

  it("prefers the app's own messages", () => {
    expect(
      toAuthError(
        { code: "INVALID_OTP" },
        { messages: { INVALID_OTP: "Nope." } }
      ).message
    ).toBe("Nope.");
  });

  it("explains network failures", () => {
    expect(toAuthError(new TypeError("Failed to fetch")).code).toBe(
      "NETWORK_ERROR"
    );
    expect(toAuthError({ status: 0 }).code).toBe("NETWORK_ERROR");
  });

  it("maps HTTP statuses when there is no code", () => {
    expect(toAuthError({ status: 429 }).code).toBe("TOO_MANY_REQUESTS");
    expect(toAuthError({ status: 503 }).code).toBe("SERVER_ERROR");
  });

  it("never shows raw server messages", () => {
    const error = toAuthError({ message: "SQL error at users.email_idx" });
    expect(error.code).toBe("UNKNOWN_ERROR");
    expect(error.message).not.toContain("SQL");
  });

  it("never shows the server's text by default", () => {
    expect(
      toAuthError({ code: "INVALID_OTP", message: "Invalid OTP" }).message
    ).toBe(defaultMessages.INVALID_OTP);
  });
});

describe("toAuthError with Problem Details (Hono Kit / Hono Startup)", () => {
  const problem = {
    type: "about:blank",
    title: "Bad Request",
    status: 400,
    detail: "Invalid OTP",
    instance: "/auth/sign-in/email-otp",
    code: "invalid-otp"
  };

  it("reads kebab-case codes", () => {
    expect(toAuthError(problem)).toEqual({
      code: "INVALID_OTP",
      message: defaultMessages.INVALID_OTP
    });
  });

  it("maps Hono Kit's own problem codes", () => {
    expect(toAuthError({ status: 429, code: "rate-limited" }).code).toBe(
      "TOO_MANY_REQUESTS"
    );
    expect(toAuthError({ status: 503, code: "unavailable" }).code).toBe(
      "SERVER_ERROR"
    );
    expect(toAuthError({ status: 403, code: "forbidden" }).code).toBe(
      "FORBIDDEN"
    );
  });

  it("finds codes from the detail when there is no code", () => {
    expect(toAuthError({ status: 400, detail: "Email is the same" }).code).toBe(
      "EMAIL_IS_THE_SAME"
    );
  });

  it("treats validation problems as VALIDATION_ERROR", () => {
    const error = toAuthError({
      status: 422,
      title: "Validation Error",
      detail: "Request validation failed",
      errors: [
        { field: "email", message: "Invalid email", code: "invalid_format" }
      ]
    });
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe(defaultMessages.VALIDATION_ERROR);
  });
});

describe('toAuthError with errorMessages: "server"', () => {
  const server = { errorMessages: "server" } as const;

  it("shows Problem Details' detail", () => {
    expect(
      toAuthError(
        { status: 400, code: "invalid-otp", detail: "Wrong code." },
        server
      )
    ).toEqual({ code: "INVALID_OTP", message: "Wrong code." });
  });

  it("shows Better Auth's message", () => {
    expect(
      toAuthError(
        { status: 400, code: "INVALID_OTP", message: "Invalid OTP" },
        server
      ).message
    ).toBe("Invalid OTP");
  });

  it("shows the first field error of a validation problem", () => {
    expect(
      toAuthError(
        {
          status: 422,
          detail: "Request validation failed",
          errors: [{ field: "email", message: "Enter a valid email" }]
        },
        server
      ).message
    ).toBe("Enter a valid email");
  });

  it("shows the server's text for codes we don't know", () => {
    expect(
      toAuthError(
        {
          status: 402,
          code: "payment-required",
          detail: "Upgrade to continue"
        },
        server
      )
    ).toEqual({ code: "PAYMENT_REQUIRED", message: "Upgrade to continue" });
  });

  it("falls back to our message when the server sent no text", () => {
    expect(toAuthError({ status: 429 }, server).message).toBe(
      defaultMessages.TOO_MANY_REQUESTS
    );
    expect(toAuthError(new TypeError("Failed to fetch"), server).message).toBe(
      defaultMessages.NETWORK_ERROR
    );
  });

  it("keeps our message for errors raised in the browser", () => {
    expect(
      toAuthError({ code: "AUTH_CANCELLED", message: "auth cancelled" }, server)
        .message
    ).toBe(defaultMessages.AUTH_CANCELLED);
    expect(
      toAuthError(
        { code: "ERROR_CEREMONY_ABORTED", message: "aborted" },
        server
      ).message
    ).toBe(defaultMessages.ERROR_CEREMONY_ABORTED);
  });

  it("still lets the app's own messages win", () => {
    expect(
      toAuthError(
        { code: "invalid-otp", detail: "Invalid OTP" },
        { errorMessages: "server", messages: { INVALID_OTP: "Mine." } }
      ).message
    ).toBe("Mine.");
  });
});
