/**
 * Bot checks (captcha) for the requests that send email, matching Better Auth's
 * `captcha()` server plugin: the token goes in the `x-captcha-response` header.
 */

/** Providers with a built-in widget. Same names as Better Auth's server plugin. */
export type CaptchaProvider =
  | "cloudflare-turnstile"
  | "google-recaptcha"
  | "hcaptcha";

export interface CaptchaOptions {
  /** The provider set in Better Auth's `captcha()` plugin on your server. */
  provider?: CaptchaProvider;
  /**
   * Your provider's public site key. When empty, the bot check is off, so you can pass
   * an environment variable that is only set in production.
   */
  siteKey?: string | null | undefined;
  /**
   * Paths (after `basePath`) that need a token, like the server plugin's `endpoints`.
   * A `*` matches anything. Copy the list from your server.
   * Default: `["/email-otp/send-verification-otp", "/sign-in/magic-link"]`,
   * the requests that email a sign-in passcode or link.
   */
  endpoints?: string[];
  /** Action name sent with the token, for servers that check `expectedAction`. */
  action?: string;
  /**
   * Bring your own widget or provider: return a fresh token for each call.
   * Replaces the built-in widget, so `provider` and `siteKey` aren't needed.
   */
  getToken?: () => Promise<string>;
}

export const defaultCaptchaEndpoints = [
  "/email-otp/send-verification-otp",
  "/sign-in/magic-link"
];

export interface ResolvedCaptcha {
  enabled: boolean;
  endpoints: string[];
  provider: CaptchaProvider | null;
  siteKey: string | null;
  action: string | null;
  getToken: (() => Promise<string>) | null;
}

export function resolveCaptcha(
  captcha: CaptchaOptions | undefined
): ResolvedCaptcha {
  const siteKey = captcha?.siteKey?.trim() || null;
  const getToken = captcha?.getToken ?? null;
  const provider = captcha?.provider ?? null;
  return {
    enabled: Boolean(getToken || (provider && siteKey)),
    endpoints: captcha?.endpoints ?? defaultCaptchaEndpoints,
    provider,
    siteKey,
    action: captcha?.action ?? null,
    getToken
  };
}

/** The part of a request URL after the base path, like the server plugin compares. */
export function endpointPath(url: string | URL, basePath: string): string {
  let path = new URL(String(url), "http://localhost").pathname;
  const base = basePath.replace(/\/+$/, "");
  if (base && (path === base || path.startsWith(`${base}/`)))
    path = path.slice(base.length);
  path = path.replace(/\/{2,}/g, "/").replace(/(.)\/$/, "$1");
  return path.startsWith("/") ? path : `/${path}`;
}

/** True when a path is in the list. `*` matches any run of characters. */
export function matchesEndpoint(path: string, endpoints: string[]): boolean {
  return endpoints.some(endpoint => {
    if (!endpoint.includes("*")) return endpoint === path;
    const pattern = endpoint
      .split("*")
      .map(part => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    return new RegExp(`^${pattern}$`).test(path);
  });
}

/** A failure the store turns into a message for the user. */
export class CaptchaError extends Error {
  readonly code: "CAPTCHA_FAILED" | "CAPTCHA_UNAVAILABLE";

  constructor(code: "CAPTCHA_FAILED" | "CAPTCHA_UNAVAILABLE") {
    super(code);
    this.name = "CaptchaError";
    this.code = code;
  }
}

const scripts: Record<CaptchaProvider, (siteKey: string) => string> = {
  "cloudflare-turnstile": () =>
    "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
  "google-recaptcha": siteKey =>
    `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`,
  hcaptcha: () => "https://js.hcaptcha.com/1/api.js?render=explicit"
};

const globals: Record<CaptchaProvider, string> = {
  "cloudflare-turnstile": "turnstile",
  "google-recaptcha": "grecaptcha",
  hcaptcha: "hcaptcha"
};

const loading = new Map<string, Promise<unknown>>();

/** Loads a provider's script once. A failed load can be tried again. */
function loadScript(provider: CaptchaProvider, siteKey: string) {
  const src = scripts[provider](siteKey);
  let promise = loading.get(src);
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const existing = (window as unknown as Record<string, unknown>)[
        globals[provider]
      ];
      if (existing) return resolve(existing);
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () =>
        resolve(
          (window as unknown as Record<string, unknown>)[globals[provider]]
        );
      script.onerror = () => {
        loading.delete(src);
        script.remove();
        reject(new CaptchaError("CAPTCHA_UNAVAILABLE"));
      };
      document.head.appendChild(script);
    });
    loading.set(src, promise);
  }
  return promise;
}

interface Turnstile {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  execute(id: string): void;
  remove(id: string): void;
}

interface HCaptcha {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  execute(id: string, options: { async: true }): Promise<{ response: string }>;
  remove(id: string): void;
}

interface ReCaptcha {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: string }): Promise<string>;
}

/**
 * Gets tokens from the configured provider. The widget is drawn in the element the
 * sign-in screens attach (see `attach`), so a check that needs a click shows up in the
 * form, or in a small box in the corner when no screen is showing.
 */
export function createCaptcha(captcha: ResolvedCaptcha) {
  const slots: HTMLElement[] = [];
  let fallback: HTMLElement | null = null;

  /** Where the widget goes: the newest attached element, else a corner box. */
  function container(): HTMLElement {
    const slot = slots.at(-1);
    if (slot?.isConnected) return slot;
    if (!fallback || !fallback.isConnected) {
      fallback = document.createElement("div");
      fallback.className = "ba-captcha--floating";
      // Inline, because no stylesheet may be loaded when the store is used on its own
      fallback.style.cssText =
        "position:fixed;bottom:16px;right:16px;z-index:9999";
      document.body.appendChild(fallback);
    }
    return fallback;
  }

  /** Lets a screen show the widget inside it. Returns a function that detaches it. */
  function attach(el: HTMLElement): () => void {
    slots.push(el);
    return () => {
      const index = slots.lastIndexOf(el);
      if (index >= 0) slots.splice(index, 1);
    };
  }

  async function builtIn(): Promise<string> {
    const { provider, siteKey } = captcha;
    if (!provider || !siteKey) throw new CaptchaError("CAPTCHA_UNAVAILABLE");
    const api = await loadScript(provider, siteKey);
    const action = captcha.action ?? undefined;

    if (provider === "google-recaptcha") {
      const recaptcha = api as ReCaptcha;
      await new Promise<void>(resolve => recaptcha.ready(resolve));
      return recaptcha.execute(siteKey, { action: action ?? "submit" });
    }

    const el = document.createElement("div");
    container().replaceChildren(el);

    if (provider === "hcaptcha") {
      const hcaptcha = api as HCaptcha;
      const id = hcaptcha.render(el, { sitekey: siteKey, size: "invisible" });
      try {
        const { response } = await hcaptcha.execute(id, { async: true });
        return response;
      } finally {
        hcaptcha.remove(id);
        el.remove();
      }
    }

    const turnstile = api as Turnstile;
    let id = "";
    try {
      return await new Promise<string>((resolve, reject) => {
        const failed = () => reject(new CaptchaError("CAPTCHA_FAILED"));
        id = turnstile.render(el, {
          sitekey: siteKey,
          ...(action ? { action } : {}),
          // Invisible unless the person needs to click
          appearance: "interaction-only",
          execution: "execute",
          callback: resolve,
          "error-callback": failed,
          "expired-callback": failed,
          "timeout-callback": failed,
          "unsupported-callback": () =>
            reject(new CaptchaError("CAPTCHA_UNAVAILABLE"))
        });
        turnstile.execute(id);
      });
    } finally {
      if (id) turnstile.remove(id);
      el.remove();
    }
  }

  /** A fresh, single-use token. Throws `CaptchaError` when there's none. */
  async function getToken(): Promise<string> {
    try {
      const token = await (captcha.getToken ?? builtIn)();
      if (!token) throw new CaptchaError("CAPTCHA_FAILED");
      return token;
    } catch (error) {
      if (error instanceof CaptchaError) throw error;
      throw new CaptchaError("CAPTCHA_FAILED");
    }
  }

  return {
    enabled: captcha.enabled,
    endpoints: captcha.endpoints,
    attach,
    getToken
  };
}

export type Captcha = ReturnType<typeof createCaptcha>;
