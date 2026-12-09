import { describe, expect, it } from "vitest";

import { safeRedirect } from "../../ae/src/runtime/guards";

describe("safeRedirect", () => {
  it("accepts paths inside the app", () => {
    expect(safeRedirect("/account?tab=1", "/")).toBe("/account?tab=1");
    expect(safeRedirect(["/admin"], "/")).toBe("/admin");
  });

  it.each([
    ["another site", "https://evil.example"],
    ["a protocol-relative URL", "//evil.example"],
    ["a backslash trick", "/\\evil.example"],
    ["a relative path", "account"],
    ["javascript", "javascript:alert(1)"],
    ["nothing", undefined]
  ])("rejects %s", (_name, value) => {
    expect(safeRedirect(value, "/home")).toBe("/home");
  });
});
