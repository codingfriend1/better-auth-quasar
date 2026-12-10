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
import { memoryAdapter } from "better-auth/adapters/memory";
import { toNodeHandler } from "better-auth/node";
import { admin, emailOTP, jwt, magicLink } from "better-auth/plugins";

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
      sendVerificationOTP: async ({ email, otp, type }) =>
        printEmail(email, `Passcode (${type})`, otp)
    }),
    magicLink({
      sendMagicLink: async ({ email, url }) =>
        printEmail(email, "Sign-in link", url)
    }),
    passkey({
      rpID: "localhost",
      rpName: "Better Auth Quasar Playground",
      origin: APP_ORIGIN
    }),
    // Issues JWTs for getToken()
    jwt(),
    // Gives users a `role` field so hasRole() and `meta.roles` can be tried
    admin()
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
  if (req.url === "/dev/make-admin" && req.method === "POST") {
    // Playground helper: makes every user an admin, to try role-protected pages
    for (const user of db.user!) user.role = "admin";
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
