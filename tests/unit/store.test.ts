import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "vue";

import { useBetterAuthAdmin } from "../../ae/src/runtime/admin";
import {
  resolveOptions,
  type BetterAuthQuasarOptions
} from "../../ae/src/runtime/options";
import {
  betterAuthContextKey,
  useBetterAuthStore
} from "../../ae/src/runtime/store";

type Reply = { status?: number; body: unknown };
type Sent = { path: string; method: string; headers: Headers; body: unknown };

/** A store on a fake server. `replies` answers each path in turn. */
function setup(
  options: BetterAuthQuasarOptions,
  replies: Record<string, Reply[]> = {}
) {
  const sent: Sent[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname.replace("/api/auth", "");
      const text = await request.text();
      sent.push({
        path,
        method: request.method,
        headers: request.headers,
        body: text ? JSON.parse(text) : undefined
      });
      const reply = replies[path]?.shift() ?? { body: {} };
      return new Response(JSON.stringify(reply.body), {
        status: reply.status ?? 200,
        headers: { "content-type": "application/json" }
      });
    })
  );
  const app = createApp({});
  const pinia = createPinia();
  app.use(pinia);
  app.provide(betterAuthContextKey, {
    options: resolveOptions({ baseURL: "https://api.test", ...options })
  });
  const auth = app.runWithContext(() => useBetterAuthStore(pinia));
  const admin = app.runWithContext(() => useBetterAuthAdmin(pinia));
  return { auth, admin, sent };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("captcha", () => {
  it("sends a fresh token with each request that emails a sign-in code or link", async () => {
    let n = 0;
    const { auth, sent } = setup({
      captcha: { getToken: async () => `token-${++n}` }
    });
    await auth.sendSignInCode("a@example.com");
    await auth.sendSignInLink("a@example.com");
    expect(
      sent.map(r => [r.path, r.headers.get("x-captcha-response")])
    ).toEqual([
      ["/email-otp/send-verification-otp", "token-1"],
      ["/sign-in/magic-link", "token-2"]
    ]);
  });

  it("leaves other requests alone", async () => {
    const getToken = vi.fn(async () => "token");
    const { auth, sent } = setup({ captcha: { getToken } });
    await auth.refresh();
    expect(sent[0]?.path).toBe("/get-session");
    expect(sent[0]?.headers.has("x-captcha-response")).toBe(false);
    expect(getToken).not.toHaveBeenCalled();
  });

  it("follows the endpoints you copy from your server", async () => {
    const { auth, sent } = setup({
      captcha: {
        getToken: async () => "token",
        endpoints: ["/email-otp/request-email-change"]
      }
    });
    await auth.sendSignInCode("a@example.com");
    expect(sent[0]?.headers.has("x-captcha-response")).toBe(false);
  });

  it("doesn't send the request when there's no token", async () => {
    const { auth, sent } = setup({
      captcha: {
        getToken: async () => {
          throw new Error("closed");
        }
      }
    });
    const result = await auth.sendSignInCode("a@example.com");
    expect(result.error?.code).toBe("CAPTCHA_FAILED");
    expect(sent).toEqual([]);
  });

  it("is off without a site key", async () => {
    const { auth, sent } = setup({
      captcha: { provider: "cloudflare-turnstile", siteKey: "" }
    });
    expect(auth.captchaEnabled).toBe(false);
    await auth.sendSignInCode("a@example.com");
    expect(sent[0]?.headers.has("x-captcha-response")).toBe(false);
  });
});

const notFresh: Reply = {
  status: 403,
  body: { code: "SESSION_NOT_FRESH", message: "Session is not fresh" }
};

describe("deleteAccount", () => {
  it("signs out once the account is deleted", async () => {
    const { auth, sent } = setup(
      {},
      { "/delete-user": [{ body: { success: true, message: "User deleted" } }] }
    );
    const result = await auth.deleteAccount();
    expect(result.data).toEqual({ emailSent: false });
    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
    expect(sent.find(r => r.path === "/delete-user")?.body).toEqual({});
  });

  it("stays signed in when the server emails a confirmation link", async () => {
    const { auth, sent } = setup(
      {},
      {
        "/get-session": [
          {
            body: {
              user: { id: "u1", email: "a@example.com" },
              session: { id: "s1" }
            }
          }
        ],
        "/delete-user": [
          { body: { success: true, message: "Verification email sent" } }
        ]
      }
    );
    await auth.refresh();
    const result = await auth.deleteAccount({
      callbackURL: "https://app.example.com/sign-in"
    });
    expect(result.data).toEqual({ emailSent: true });
    expect(auth.user?.email).toBe("a@example.com");
    expect(sent.find(r => r.path === "/delete-user")?.body).toEqual({
      callbackURL: "https://app.example.com/sign-in"
    });
  });
});

describe("reauthenticate", () => {
  it("returns SESSION_NOT_FRESH by default", async () => {
    const { auth, sent } = setup({}, { "/delete-user": [notFresh] });
    const result = await auth.deleteAccount();
    expect(result.error?.code).toBe("SESSION_NOT_FRESH");
    expect(sent.filter(r => r.path === "/delete-user")).toHaveLength(1);
  });

  it("confirms it's the user, then retries once", async () => {
    const confirm = vi.fn(async () => true);
    const { auth, sent } = setup(
      { reauthenticate: confirm },
      { "/delete-user": [notFresh, { body: { success: true } }] }
    );
    const result = await auth.deleteAccount();
    expect(result.error).toBeNull();
    expect(confirm).toHaveBeenCalledOnce();
    expect(sent.filter(r => r.path === "/delete-user")).toHaveLength(2);
  });

  it("gives up when the user cancels", async () => {
    const { auth, sent } = setup(
      { reauthenticate: async () => false },
      { "/delete-user": [notFresh] }
    );
    expect((await auth.deleteAccount()).error?.code).toBe("SESSION_NOT_FRESH");
    expect(sent.filter(r => r.path === "/delete-user")).toHaveLength(1);
  });

  it("asks only once for changes made at the same time", async () => {
    const confirm = vi.fn(
      () => new Promise<boolean>(resolve => setTimeout(() => resolve(true), 5))
    );
    const { admin } = setup(
      { reauthenticate: confirm },
      {
        "/admin/unban-user": [
          notFresh,
          notFresh,
          { body: { user: { id: "1" } } },
          { body: { user: { id: "2" } } }
        ]
      }
    );
    const results = await Promise.all([
      admin.unbanUser("1"),
      admin.unbanUser("2")
    ]);
    expect(results.map(r => r.error)).toEqual([null, null]);
    expect(confirm).toHaveBeenCalledOnce();
  });
});

describe("useBetterAuthAdmin", () => {
  it("calls the admin plugin's endpoints and unwraps their answers", async () => {
    const { admin, sent } = setup(
      {},
      {
        "/admin/ban-user": [{ body: { user: { id: "u1", banned: true } } }],
        "/admin/list-users": [{ body: { users: [{ id: "u1" }], total: 1 } }]
      }
    );
    const banned = await admin.banUser("u1", { reason: "spam", expiresIn: 60 });
    expect(banned).toEqual({ data: { id: "u1", banned: true }, error: null });
    expect(sent[0]?.body).toEqual({
      userId: "u1",
      banReason: "spam",
      banExpiresIn: 60
    });

    const list = await admin.listUsers({ searchValue: "a", limit: 10 });
    expect(list.data?.total).toBe(1);
    expect(sent[1]?.method).toBe("GET");
  });

  it("returns friendly errors", async () => {
    const { admin } = setup(
      {},
      { "/admin/remove-user": [{ status: 403, body: { code: "FORBIDDEN" } }] }
    );
    expect((await admin.removeUser("u1")).error?.code).toBe("FORBIDDEN");
  });

  it("sets the email passcode switch", async () => {
    const { admin, sent } = setup(
      {},
      { "/admin/update-user": [{ body: { id: "u1" } }] }
    );
    await admin.setEmailSignIn("u1", true);
    expect(sent[0]?.body).toEqual({
      userId: "u1",
      data: { emailSignInEnabled: true }
    });
  });
});
