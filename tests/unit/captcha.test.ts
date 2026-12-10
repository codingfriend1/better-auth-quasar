import { describe, expect, it } from "vitest";

import {
  createCaptcha,
  endpointPath,
  matchesEndpoint,
  resolveCaptcha
} from "../../ae/src/runtime/captcha";
import { toAuthError } from "../../ae/src/runtime/errors";
import { defaultMessages } from "../../ae/src/runtime/messages";

describe("resolveCaptcha", () => {
  it("is off by default", () => {
    expect(resolveCaptcha(undefined).enabled).toBe(false);
  });

  it("stays off without a site key, so an unset environment variable turns it off", () => {
    expect(
      resolveCaptcha({ provider: "cloudflare-turnstile", siteKey: undefined })
        .enabled
    ).toBe(false);
    expect(
      resolveCaptcha({ provider: "cloudflare-turnstile", siteKey: " " }).enabled
    ).toBe(false);
  });

  it("is on with a provider and site key, or with getToken", () => {
    expect(
      resolveCaptcha({ provider: "hcaptcha", siteKey: "key" }).enabled
    ).toBe(true);
    expect(resolveCaptcha({ getToken: async () => "t" }).enabled).toBe(true);
  });

  it("protects the requests that email a sign-in passcode or link by default", () => {
    expect(resolveCaptcha({}).endpoints).toEqual([
      "/email-otp/send-verification-otp",
      "/sign-in/magic-link"
    ]);
  });
});

describe("endpointPath", () => {
  it("reads the path after the base path, like the server plugin", () => {
    expect(
      endpointPath(
        "https://api.example.com/api/auth/sign-in/magic-link",
        "/api/auth"
      )
    ).toBe("/sign-in/magic-link");
    expect(
      endpointPath("/api/auth//email-otp/send-verification-otp/", "/api/auth")
    ).toBe("/email-otp/send-verification-otp");
  });

  it("leaves paths outside the base path alone", () => {
    expect(endpointPath("/other/path", "/api/auth")).toBe("/other/path");
  });
});

describe("matchesEndpoint", () => {
  it("matches exact paths and * wildcards", () => {
    expect(matchesEndpoint("/sign-in/magic-link", ["/sign-in/*"])).toBe(true);
    expect(
      matchesEndpoint("/sign-in/magic-link", ["/sign-in/magic-link"])
    ).toBe(true);
    expect(matchesEndpoint("/get-session", ["/sign-in/*"])).toBe(false);
  });
});

describe("createCaptcha", () => {
  it("returns tokens from getToken", async () => {
    const captcha = createCaptcha(
      resolveCaptcha({ getToken: async () => "token-1" })
    );
    await expect(captcha.getToken()).resolves.toBe("token-1");
  });

  it("turns any failure into CAPTCHA_FAILED, with a message for people", async () => {
    const captcha = createCaptcha(
      resolveCaptcha({
        getToken: async () => {
          throw new Error("widget broke");
        }
      })
    );
    const error = await captcha.getToken().catch((e: unknown) => e);
    expect(toAuthError(error)).toEqual({
      code: "CAPTCHA_FAILED",
      message: defaultMessages.CAPTCHA_FAILED
    });
  });
});

describe("captcha errors from the server", () => {
  it("map Better Auth's captcha codes, in either spelling", () => {
    expect(toAuthError({ code: "VERIFICATION_FAILED" }).code).toBe(
      "CAPTCHA_FAILED"
    );
    expect(toAuthError({ code: "missing-response", status: 400 }).code).toBe(
      "CAPTCHA_FAILED"
    );
  });
});
