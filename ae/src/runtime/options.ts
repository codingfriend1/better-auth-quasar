import type { ErrorMessageSource } from "./errors";

/**
 * Everything an app can configure, in one place.
 * Only `baseURL` is commonly needed; everything else has a sensible default.
 */
export interface BetterAuthQuasarOptions {
  /**
   * Where your Better Auth server is, e.g. "https://api.example.com".
   * Defaults to the current site. Required when using SSR.
   */
  baseURL?: string;

  /** Path where Better Auth is mounted on the server. Default: "/api/auth". */
  basePath?: string;

  /**
   * Accounts sign in with passkeys only. Social providers configured on your server
   * can be offered on the create account screen, e.g. ["google", "apple"]: they skip
   * the email code, then the user sets up passkeys like everyone else. They are never
   * offered for signing in, because every account needs its passkey anyway.
   */
  signInMethods?: {
    /** Shown as "Continue with Google" etc. on the create account screen. Default: none. */
    socialProviders?: string[];
  };

  /**
   * Enable `getToken()`, which returns a JWT for calling your own APIs
   * (send it as `Authorization: Bearer <token>`). Needs Better Auth's `jwt()` plugin on the server.
   * Default: false.
   */
  jwt?: boolean;

  /** How the components look. Can also be set per component with the `ui` prop. */
  ui?: UiOptions;

  /**
   * Where users who lost their passkeys write to, e.g. "support@example.com".
   * Shown on the "Lost your passkeys?" screen with an "Email support" button.
   * Default: none (the screen asks users to contact support without an address).
   */
  supportEmail?: string;

  /** Number of digits in emailed codes. Must match the server. Default: 6. */
  passcodeLength?: number;

  /** App routes the extension redirects to. */
  routes?: {
    /** The page that shows <BetterAuthLogin>. Default: "/sign-in". */
    signIn?: string;
    /** The account page. Default: "/account". */
    account?: string;
    /** Where to go after signing in, unless the user was sent to sign in from another page. Default: "/". */
    afterSignIn?: string;
    /** Where to go after signing out or deleting the account. Default: same as `signIn`. */
    afterSignOut?: string;
    /** Where to send signed-in users who lack a role a page needs. Default: "/". */
    noAccess?: string;
  };

  /**
   * Protect pages using route meta: `requiresAuth` and `roles`.
   * Set to false to write your own guards. Default: true.
   */
  routeGuards?: boolean;

  /**
   * Reads the roles of a user for `hasRole()`.
   * Default: reads `user.role`, which can be a string ("admin" or "admin,editor") or an array.
   * This matches Better Auth's admin plugin.
   */
  getRoles?: (user: AuthUser) => string[];

  /**
   * Called when the user asks for a copy of their data.
   * Send the request to your server here. When not set, the option is hidden.
   */
  onDataExportRequest?: (user: AuthUser) => Promise<void> | void;

  /** Replace any text or error message shown to users. See `defaultMessages` for every key. */
  messages?: Partial<Record<string, string>>;

  /**
   * Whose words users see when something goes wrong.
   * "client": this extension's plain-language messages (never shows raw server text).
   * "server": the text your server sent (Better Auth's `message`, or Problem Details' `detail`),
   * falling back to the extension's message when the server sent none.
   * Messages you set in `messages` always win. Default: "client".
   */
  errorMessages?: ErrorMessageSource;
}

/** Visual settings that map to Quasar's own component styles. */
export interface UiOptions {
  /** Style of text fields, like Quasar's QInput. Default: "outlined". */
  inputStyle?: "outlined" | "filled" | "standout" | "underlined" | "borderless";
  /** Corners of buttons and fields. Default: "default" (slightly rounded). */
  shape?: "default" | "rounded" | "square";
  /** Smaller fields and buttons, for tight spaces. Default: false. */
  dense?: boolean;
  /** Quasar color name for buttons and links, e.g. "primary", "secondary", "teal". Default: "primary". */
  color?: string;
  /**
   * Social sign-in buttons: "full" shows "Continue with Google" on each,
   * "icons" puts logo-only buttons side by side in one row. Default: "full".
   */
  socialButtons?: "full" | "icons";
  /**
   * Light or dark text and fields, for a dark card on a light page or the other way round.
   * Default: follows Quasar's Dark plugin.
   */
  dark?: boolean;
}

export interface ResolvedUi {
  inputStyle: NonNullable<UiOptions["inputStyle"]>;
  shape: NonNullable<UiOptions["shape"]>;
  dense: boolean;
  color: string;
  socialButtons: NonNullable<UiOptions["socialButtons"]>;
  /** null: follow Quasar's Dark plugin. */
  dark: boolean | null;
}

export function resolveUi(
  ui: UiOptions | undefined,
  base?: ResolvedUi
): ResolvedUi {
  return {
    inputStyle: ui?.inputStyle ?? base?.inputStyle ?? "outlined",
    shape: ui?.shape ?? base?.shape ?? "default",
    dense: ui?.dense ?? base?.dense ?? false,
    color: ui?.color ?? base?.color ?? "primary",
    socialButtons: ui?.socialButtons ?? base?.socialButtons ?? "full",
    dark: ui?.dark ?? base?.dark ?? null
  };
}

/**
 * "pending": sign-up isn't finished. "locked": support removed the passkeys; once
 * approved, the user signs in with an emailed code and sets up new ones.
 */
export type AccountStatus = "pending" | "active" | "locked";

/** The user fields the extension relies on. Your server can add more. */
export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  name: string;
  image?: string | null | undefined;
  role?: string | string[] | null | undefined;
  /**
   * Set by the server's account-security plugin. Anything but "active" means setup
   * isn't finished (passkey and backup key); such users only see the setup screens.
   */
  accountStatus?: AccountStatus | null | undefined;
  /** When the account will be deleted, if a deletion is scheduled. */
  deleteAfter?: Date | string | null | undefined;
  /** Why: "inactive" or "user_requested". */
  deletionReason?: string | null | undefined;
  /** Locked accounts: when support removed the passkeys. */
  lockedAt?: Date | string | null | undefined;
  /** Locked accounts: when support may send a reset code. */
  resetAllowedAt?: Date | string | null | undefined;
  /** Locked accounts: when support may delete the account. */
  deleteAllowedAt?: Date | string | null | undefined;
  /** Locked accounts: emailed codes work until then, once support approves. */
  resetApprovedUntil?: Date | string | null | undefined;
  createdAt: Date;
  updatedAt: Date;
  [field: string]: unknown;
}

export type ResolvedOptions = ReturnType<typeof resolveOptions>;

export function resolveOptions(options: BetterAuthQuasarOptions) {
  const signIn = options.routes?.signIn ?? "/sign-in";

  return {
    baseURL: options.baseURL?.replace(/\/+$/, ""),
    basePath: options.basePath ?? "/api/auth",
    signInMethods: {
      socialProviders: options.signInMethods?.socialProviders ?? []
    },
    supportEmail: options.supportEmail?.trim() || null,
    passcodeLength: options.passcodeLength ?? 6,
    ui: resolveUi(options.ui),
    jwt: options.jwt ?? false,
    routes: {
      signIn,
      account: options.routes?.account ?? "/account",
      afterSignIn: options.routes?.afterSignIn ?? "/",
      afterSignOut: options.routes?.afterSignOut ?? signIn,
      noAccess: options.routes?.noAccess ?? "/"
    },
    routeGuards: options.routeGuards ?? true,
    getRoles: options.getRoles ?? readRoleField,
    onDataExportRequest: options.onDataExportRequest,
    messages: options.messages ?? {},
    errorMessages: options.errorMessages ?? "client"
  };
}

function readRoleField(user: AuthUser): string[] {
  const { role } = user;
  if (Array.isArray(role)) return role;
  if (typeof role === "string") {
    return role
      .split(",")
      .map(r => r.trim())
      .filter(Boolean);
  }
  return [];
}
