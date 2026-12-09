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
      toAuthError({ code: "INVALID_OTP" }, { INVALID_OTP: "Nope." }).message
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
});
