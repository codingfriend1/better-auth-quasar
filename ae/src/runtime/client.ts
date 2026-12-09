import { passkeyClient } from "@better-auth/passkey/client";
import { emailOTPClient, magicLinkClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/client";

import type { ResolvedOptions } from "./options";

/** Creates the Better Auth client with the plugins this extension uses. */
export function createClient(
  options: ResolvedOptions,
  requestHeaders?: Record<string, string>
) {
  return createAuthClient({
    ...(options.baseURL ? { baseURL: options.baseURL } : {}),
    basePath: options.basePath,
    plugins: [emailOTPClient(), magicLinkClient(), passkeyClient()],
    fetchOptions: {
      // Sends the session cookie to an API on another domain
      credentials: "include",
      // During SSR, forward the visitor's cookie so the server sees their session
      ...(requestHeaders ? { headers: requestHeaders } : {})
    }
  });
}

export type BetterAuthClient = ReturnType<typeof createClient>;
