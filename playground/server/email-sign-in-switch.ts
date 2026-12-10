/**
 * The server side of the account page's "Allow one-time passcodes sent to your email"
 * switch, as a small Better Auth plugin. Copy it into your own server.
 *
 * Mostly Better Auth's own features:
 * - the setting is a user field, `emailSignInEnabled` (default true), which users change
 *   with Better Auth's own `updateUser`
 * - support turns it back on with the admin plugin's `POST /api/admin/update-user`
 *   `{ userId, data: { emailSignInEnabled: true } }`
 *
 * The plugin only adds the rules:
 * - turning it off needs a recent sign-in and at least one passkey
 * - while it's off, emailed passcodes and sign-in links don't sign in to the account
 *   (send `emailSignInOffEmail` instead of the code, so the screen never reveals it)
 * - while it's off, the last passkey can't be removed
 */
import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx
} from "better-auth/api";

/** Error codes the extension has messages for. */
const fail = (code: string) =>
  new APIError("BAD_REQUEST", { code, message: code });

export function emailSignInSwitch() {
  return {
    id: "email-sign-in-switch",
    schema: {
      user: {
        fields: {
          emailSignInEnabled: {
            type: "boolean",
            required: false,
            defaultValue: true,
            // Users change it with updateUser; the hook below checks the rules
            input: true
          }
        }
      }
    },
    hooks: {
      before: [
        {
          matcher: ctx => ctx.path === "/update-user",
          handler: createAuthMiddleware(async ctx => {
            const enabled = (ctx.body as Record<string, unknown> | undefined)
              ?.emailSignInEnabled;
            if (enabled === undefined) return;
            const session = await getSessionFromCtx(ctx);
            if (!session) return;
            // A stolen session cookie alone can't change how the account signs in
            const age =
              Date.now() - new Date(session.session.createdAt).getTime();
            if (age > ctx.context.sessionConfig.freshAge * 1000)
              throw new APIError("FORBIDDEN", {
                code: "SESSION_NOT_FRESH",
                message: "SESSION_NOT_FRESH"
              });
            if (
              enabled === false &&
              (await countPasskeys(ctx, session.user.id)) === 0
            )
              throw fail("PASSKEY_REQUIRED");
          })
        },
        {
          // With email codes off, the passkeys are the only way in: keep at least one
          matcher: ctx => ctx.path === "/passkey/delete-passkey",
          handler: createAuthMiddleware(async ctx => {
            const session = await getSessionFromCtx(ctx);
            if (!session || !isOff(session.user)) return;
            if ((await countPasskeys(ctx, session.user.id)) <= 1)
              throw fail("LAST_PASSKEY");
          })
        }
      ]
    },
    init() {
      return {
        options: {
          databaseHooks: {
            session: {
              create: {
                // Codes and links sent before the switch was turned off stop working too
                before: async (session, ctx) => {
                  if (
                    ctx?.path !== "/sign-in/email-otp" &&
                    ctx?.path !== "/magic-link/verify"
                  )
                    return;
                  const user = await ctx.context.internalAdapter.findUserById(
                    session.userId
                  );
                  if (isOff(user))
                    // The same error as a wrong code, so nobody learns the setting
                    throw fail("INVALID_OTP");
                }
              }
            }
          }
        }
      };
    }
  } satisfies BetterAuthPlugin;
}

/** The user turned email sign-in off. A missing field (older rows) counts as on. */
const isOff = (user: object | null | undefined) =>
  (user as { emailSignInEnabled?: boolean } | null | undefined)
    ?.emailSignInEnabled === false;

type Ctx = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

function countPasskeys(ctx: Ctx, userId: string) {
  return ctx.context.adapter.count({
    model: "passkey",
    where: [{ field: "userId", value: userId }]
  });
}

/** The email to send instead of a code or link while email sign-in is off. */
export const emailSignInOffEmail = {
  subject: "Email passcodes are turned off for your account",
  text: "Someone asked to sign in to your account with a code or link sent to this email. You turned that off, so no code was sent.\n\nSign in with your passkey. If you lost your passkeys, contact our support team."
};

/** True when the account with this email has turned email sign-in off. */
export async function emailSignInOff(
  ctx: { context: Ctx["context"] } | undefined,
  email: string
) {
  const found = await ctx?.context.internalAdapter.findUserByEmail(
    email.toLowerCase()
  );
  return isOff(found?.user);
}
