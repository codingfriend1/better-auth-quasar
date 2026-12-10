import { describe, expect, it } from "vitest";

import { resolveOptions, resolveUi } from "../../ae/src/runtime/options";

describe("resolveOptions", () => {
  it("fills in every default", () => {
    const options = resolveOptions({});
    expect(options.basePath).toBe("/api/auth");
    expect(options.adminPath).toBe("/api/admin");
    expect(options.passcodeLength).toBe(6);
    expect(options.signInMethods).toEqual({
      passkey: true,
      magicLink: true,
      socialProviders: []
    });
    expect(options.routes.afterSignOut).toBe("/sign-in");
    expect(options.errorMessages).toBe("client");
    expect(options.ui).toEqual({
      inputStyle: "outlined",
      shape: "default",
      dense: false,
      color: "primary",
      socialButtons: "full",
      dark: null
    });
  });

  it("removes trailing slashes from adminPath", () => {
    expect(resolveOptions({ adminPath: "/auth/admin/" }).adminPath).toBe(
      "/auth/admin"
    );
  });

  it("removes trailing slashes from baseURL", () => {
    expect(
      resolveOptions({ baseURL: "https://api.example.com//" }).baseURL
    ).toBe("https://api.example.com");
  });

  it("sends users to the sign-in page after signing out, wherever it is", () => {
    expect(
      resolveOptions({ routes: { signIn: "/login" } }).routes.afterSignOut
    ).toBe("/login");
  });

  it("reads roles from a string, a comma-separated string, or an array", () => {
    const { getRoles } = resolveOptions({});
    const user = (role: unknown) => ({ role }) as never;
    expect(getRoles(user("admin"))).toEqual(["admin"]);
    expect(getRoles(user("admin, editor"))).toEqual(["admin", "editor"]);
    expect(getRoles(user(["editor"]))).toEqual(["editor"]);
    expect(getRoles(user(null))).toEqual([]);
  });
});

describe("resolveUi", () => {
  it("lets a component override only what it sets", () => {
    const app = resolveUi({ color: "teal", shape: "rounded" });
    expect(resolveUi({ dense: true }, app)).toEqual({
      inputStyle: "outlined",
      shape: "rounded",
      dense: true,
      color: "teal",
      socialButtons: "full",
      dark: null
    });
  });
});
