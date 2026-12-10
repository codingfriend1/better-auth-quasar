import { passkeyClient } from "@better-auth/passkey/client";
import { emailOTPClient, magicLinkClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/client";

import { endpointPath, matchesEndpoint, type Captcha } from "./captcha";
import type { ResolvedOptions } from "./options";

/** Creates the Better Auth client with the plugins this extension uses. */
export function createClient(
  options: ResolvedOptions,
  requestHeaders?: Record<string, string>,
  captcha?: Captcha
) {
  return createAuthClient({
    ...(options.baseURL ? { baseURL: options.baseURL } : {}),
    basePath: options.basePath,
    plugins: [emailOTPClient(), magicLinkClient(), passkeyClient()],
    fetchOptions: {
      // Sends the session cookie to an API on another domain
      credentials: "include",
      // During SSR, forward the visitor's cookie so the server sees their session
      ...(requestHeaders ? { headers: requestHeaders } : {}),
      // Adds a fresh bot check token to the requests the server's captcha() plugin checks
      ...(captcha?.enabled
        ? {
            onRequest: async (context: {
              url: string | URL;
              headers: Headers;
            }) => {
              const path = endpointPath(context.url, options.basePath);
              if (!matchesEndpoint(path, captcha.endpoints)) return;
              if (context.headers.has("x-captcha-response")) return; // the app sent its own
              context.headers.set(
                "x-captcha-response",
                await captcha.getToken()
              );
            }
          }
        : {})
    }
  });
}

export type BetterAuthClient = ReturnType<typeof createClient>;
