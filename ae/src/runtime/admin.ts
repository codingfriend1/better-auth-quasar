import { defineStore } from "pinia";

import type { AuthResult } from "./errors";
import type { AuthSession } from "./store";
import { useBetterAuthStore } from "./store";
import type { AuthUser } from "./options";

/** A user as Better Auth's admin plugin returns it. */
export interface AdminUser extends AuthUser {
  role?: string | string[] | null | undefined;
  banned?: boolean | null | undefined;
  banReason?: string | null | undefined;
  banExpires?: Date | string | null | undefined;
}

/** Search, filter, sort and page through users. Mirrors the admin plugin's `list-users`. */
export interface ListUsersQuery {
  searchValue?: string;
  searchField?: "email" | "name";
  searchOperator?: "contains" | "starts_with" | "ends_with";
  filterField?: string;
  filterValue?: string | number | boolean;
  filterOperator?: "eq" | "ne" | "lt" | "lte" | "gt" | "gte" | "contains";
  sortBy?: string;
  sortDirection?: "asc" | "desc";
  limit?: number;
  offset?: number;
}

export interface UserList {
  users: AdminUser[];
  total: number;
  limit?: number;
  offset?: number;
}

type Response<T> = Promise<{ data: T | null; error: unknown }>;

/**
 * For your support team: manage users through Better Auth's admin plugin
 * (`admin()` on the server). Every action returns `{ data, error }` like the main store,
 * and, with the `reauthenticate` option, confirms it's the admin and retries once when
 * the server wants a recent sign-in.
 *
 * Only apps that call `useBetterAuthAdmin()` include it.
 */
export const useBetterAuthAdmin = defineStore("better-auth-admin", () => {
  const auth = useBetterAuthStore();

  function get<T>(path: string, query: object = {}): Promise<AuthResult<T>> {
    return auth.call(
      client =>
        client.$fetch<T>(path, {
          method: "GET",
          query: withoutEmpty(query)
        }) as Response<T>
    );
  }

  function post<T>(path: string, body: object): Promise<AuthResult<T>> {
    return auth.call(
      client => client.$fetch<T>(path, { method: "POST", body }) as Response<T>
    );
  }

  /** Users, with search, filters, sorting and paging. */
  function listUsers(query: ListUsersQuery = {}) {
    return get<UserList>("/admin/list-users", query);
  }

  /** One user by id. */
  function getUser(userId: string) {
    return get<AdminUser>("/admin/get-user", { id: userId });
  }

  /** Changes any of a user's fields, including ones your server adds. */
  async function updateUser(userId: string, data: Record<string, unknown>) {
    return post<AdminUser>("/admin/update-user", { userId, data });
  }

  /** Sets a user's role, or several roles. */
  async function setRole(userId: string, role: string | string[]) {
    return unwrapUser(post("/admin/set-role", { userId, role }));
  }

  /**
   * Bans a user and signs them out everywhere.
   * `expiresIn` is in seconds; leave it out for a ban with no end.
   */
  async function banUser(
    userId: string,
    { reason, expiresIn }: { reason?: string; expiresIn?: number } = {}
  ) {
    return unwrapUser(
      post("/admin/ban-user", {
        userId,
        ...(reason ? { banReason: reason } : {}),
        ...(expiresIn ? { banExpiresIn: expiresIn } : {})
      })
    );
  }

  async function unbanUser(userId: string) {
    return unwrapUser(post("/admin/unban-user", { userId }));
  }

  /** A user's active sessions (devices). */
  async function listUserSessions(
    userId: string
  ): Promise<AuthResult<AuthSession[]>> {
    const result = await post<{ sessions: AuthSession[] }>(
      "/admin/list-user-sessions",
      { userId }
    );
    return result.error
      ? { data: null, error: result.error }
      : { data: result.data.sessions, error: null };
  }

  /** Signs a user out of one session, by its token. */
  async function revokeUserSession(sessionToken: string) {
    return done(post("/admin/revoke-user-session", { sessionToken }));
  }

  /** Signs a user out everywhere. */
  async function revokeUserSessions(userId: string) {
    return done(post("/admin/revoke-user-sessions", { userId }));
  }

  /** Permanently deletes a user. */
  async function removeUser(userId: string) {
    return done(post("/admin/remove-user", { userId }));
  }

  /**
   * True when the signed-in admin may do something, by your server's access control,
   * e.g. `{ user: ["ban"] }`.
   */
  async function hasPermission(
    permissions: Record<string, string[]>
  ): Promise<AuthResult<boolean>> {
    const result = await post<{ success: boolean }>("/admin/has-permission", {
      permissions
    });
    return result.error
      ? { data: null, error: result.error }
      : { data: Boolean(result.data.success), error: null };
  }

  /**
   * Turns "Allow one-time passcodes sent to your email" on or off for a user. Turning it
   * on lets someone who lost their passkeys sign in with a code and add a new one.
   */
  function setEmailSignIn(userId: string, enabled: boolean) {
    return updateUser(userId, { emailSignInEnabled: enabled });
  }

  /** Finds a user by email address and turns email passcodes back on for them. */
  function enableEmailSignInFor(email: string) {
    return auth.enableEmailSignInFor(email);
  }

  return {
    listUsers,
    getUser,
    updateUser,
    setRole,
    banUser,
    unbanUser,
    listUserSessions,
    revokeUserSession,
    revokeUserSessions,
    removeUser,
    hasPermission,
    setEmailSignIn,
    enableEmailSignInFor
  };
});

async function unwrapUser(
  request: Promise<AuthResult<{ user: AdminUser }>>
): Promise<AuthResult<AdminUser>> {
  const result = await request;
  return result.error
    ? { data: null, error: result.error }
    : { data: result.data.user, error: null };
}

async function done(
  request: Promise<AuthResult<unknown>>
): Promise<AuthResult> {
  const result = await request;
  return result.error
    ? { data: null, error: result.error }
    : { data: undefined, error: null };
}

/** Leaves out unset values, so they aren't sent as "undefined". */
function withoutEmpty(
  query: object
): Record<string, string | number | boolean> {
  return Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  ) as Record<string, string | number | boolean>;
}
