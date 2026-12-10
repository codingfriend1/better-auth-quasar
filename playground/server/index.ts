/**
 * A local Better Auth server for trying the extension in the playground.
 * Not part of the extension. Data lives in memory and is lost on restart.
 * Emails are printed to this terminal instead of being sent.
 *
 *   pnpm --filter playground server
 */
import { createServer } from "node:http";

import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { createAuthMiddleware, freshSessionMiddleware } from "better-auth/api";
import { memoryAdapter } from "better-auth/adapters/memory";
import { toNodeHandler } from "better-auth/node";
import { admin, emailOTP, jwt, magicLink } from "better-auth/plugins";

import {
  emailSignInOff,
  emailSignInOffEmail,
  emailSignInSwitch
} from "./email-sign-in-switch";

const PORT = 8787;
const APP_ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:9000";

const db: Record<string, Record<string, unknown>[]> = {
  user: [],
  session: [],
  account: [],
  verification: [],
  passkey: [],
  jwks: []
};

/** Every "sent" email, newest last. Read by the automated tests through /dev/last-email. */
const outbox: { to: string; subject: string; body: string }[] = [];

function printEmail(to: string, subject: string, body: string) {
  outbox.push({ to: to.toLowerCase(), subject, body });
  console.log(`\n✉️  To: ${to}\n   ${subject}\n   ${body}\n`);
}

export const auth = betterAuth({
  hooks: {
    // Better Auth only checks for a signed-in session here; also ask for a recent sign-in
    before: createAuthMiddleware(async ctx => {
      if (ctx.path === "/email-otp/request-email-change")
        await freshSessionMiddleware(ctx);
    })
  },
  baseURL: `http://localhost:${PORT}`,
  secret: "playground-secret-not-for-production-use-0123456789",
  trustedOrigins: [APP_ORIGIN],
  database: memoryAdapter(db),
  user: { deleteUser: { enabled: true } },
  // Add real client IDs and secrets (from each provider's developer console) to try social sign-in.
  // Callback URL to register with each provider: http://localhost:8787/api/auth/callback/<provider>
  socialProviders: {
    ...(process.env.GOOGLE_CLIENT_ID && {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!
      }
    }),
    ...(process.env.MICROSOFT_CLIENT_ID && {
      microsoft: {
        clientId: process.env.MICROSOFT_CLIENT_ID,
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET!
      }
    }),
    ...(process.env.APPLE_CLIENT_ID && {
      apple: {
        clientId: process.env.APPLE_CLIENT_ID,
        clientSecret: process.env.APPLE_CLIENT_SECRET!
      }
    }),
    ...(process.env.GITHUB_CLIENT_ID && {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!
      }
    })
  },
  plugins: [
    emailOTP({
      changeEmail: { enabled: true },
      sendVerificationOTP: async ({ email, otp, type }, ctx) => {
        // Turned off on the account page: explain in the email, never on screen
        if (type === "sign-in" && (await emailSignInOff(ctx, email)))
          printEmail(
            email,
            emailSignInOffEmail.subject,
            emailSignInOffEmail.text
          );
        else printEmail(email, `Passcode (${type})`, otp);
      }
    }),
    magicLink({
      sendMagicLink: async ({ email, url }, ctx) => {
        if (await emailSignInOff(ctx, email))
          printEmail(
            email,
            emailSignInOffEmail.subject,
            emailSignInOffEmail.text
          );
        else printEmail(email, "Sign-in link", url);
      }
    }),
    passkey({
      rpID: "localhost",
      rpName: "Better Auth Quasar Playground",
      origin: APP_ORIGIN
    }),
    // Issues JWTs for getToken()
    jwt(),
    // Gives users a `role` field so hasRole() and `meta.roles` can be tried,
    // and lets support turn email passcodes back on (POST /admin/update-user)
    admin(),
    // "Allow one-time passcodes sent to your email" on the account page
    emailSignInSwitch()
  ]
});

const handleAuth = toNodeHandler(auth);

createServer((req, res) => {
  // Allow the playground app (another port) to call this server with cookies
  res.setHeader("Access-Control-Allow-Origin", APP_ORIGIN);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204).end();
    return;
  }
  if (req.url?.startsWith("/dev/make-admin") && req.method === "POST") {
    // Playground helper: makes every user (or just ?email=) an admin, to try role-protected pages
    const email = new URL(req.url, "http://localhost").searchParams
      .get("email")
      ?.toLowerCase();
    for (const user of db.user!)
      if (!email || user.email === email) user.role = "admin";
    res.writeHead(200).end("ok");
    return;
  }
  if (req.url?.startsWith("/dev/age-sessions") && req.method === "POST") {
    // Test helper: makes ?email='s sessions two days old, so sensitive changes ask for a fresh sign-in
    const email = new URL(req.url, "http://localhost").searchParams
      .get("email")
      ?.toLowerCase();
    const ids = new Set(
      db.user!.filter(u => u.email === email).map(u => u.id as string)
    );
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    for (const session of db.session!)
      if (ids.has(session.userId as string)) session.createdAt = twoDaysAgo;
    res.writeHead(200).end("ok");
    return;
  }
  if (req.url?.startsWith("/dev/last-email") && req.method === "GET") {
    // Test helper: the newest email sent to ?to=address, as JSON
    const to = new URL(req.url, "http://localhost").searchParams
      .get("to")
      ?.toLowerCase();
    const email = outbox.findLast(e => e.to === to);
    res.writeHead(email ? 200 : 404, { "Content-Type": "application/json" });
    res.end(JSON.stringify(email ?? null));
    return;
  }
  void handleAuth(req, res);
}).listen(PORT, () => {
  console.log(
    `Better Auth playground server: http://localhost:${PORT}/api/auth (app: ${APP_ORIGIN})`
  );
});
