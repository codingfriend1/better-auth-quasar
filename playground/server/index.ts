/**
 * A local Better Auth server for trying the extension in the playground.
 * Not part of the extension. Data lives in memory and is lost on restart.
 * Emails are printed to this terminal instead of being sent.
 * The passkey-only rules live in ./account-security.ts.
 *
 *   pnpm --filter playground server
 */
import { createServer } from "node:http";

import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { toNodeHandler } from "better-auth/node";
import { admin, emailOTP, jwt } from "better-auth/plugins";

import {
  accountSecurity,
  runAccountMaintenance,
  type AccountSecurityOptions
} from "./account-security";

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

const securityOptions: AccountSecurityOptions = {
  sendEmail: ({ to, subject, text }) => printEmail(to, subject, text),
  // A reviewer's approval sends Better Auth's own emailed sign-in code (worded below)
  sendResetCode: email =>
    auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } })
};

export const auth = betterAuth({
  baseURL: `http://localhost:${PORT}`,
  secret: "playground-secret-not-for-production-use-0123456789",
  trustedOrigins: [APP_ORIGIN],
  database: memoryAdapter(db),
  user: { deleteUser: { enabled: true } },
  // Passkey checks right before sensitive changes count as fresh for 10 minutes
  session: { freshAge: 10 * 60 },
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
    // Email codes only confirm an address: at sign-up, and for a new address when
    // changing email. Existing accounts sign in with passkeys (see accountSecurity).
    emailOTP({
      changeEmail: { enabled: true },
      sendVerificationOTP: async ({ email, otp, type }) => {
        const existing = db.user!.find(u => u.email === email.toLowerCase());
        const status = existing?.accountStatus;
        const approvedUntil = existing?.resetApprovedUntil as Date | undefined;
        if (type !== "sign-in" || !existing || status === "pending") {
          printEmail(email, `Passcode (${type})`, otp);
        } else if (
          status === "locked" &&
          approvedUntil &&
          approvedUntil > new Date()
        ) {
          // A reviewer approved a reset: the code signs in to set up new passkeys
          const link = new URL("/sign-in", APP_ORIGIN);
          link.searchParams.set("step", "reset");
          link.searchParams.set("email", email);
          // The fragment never reaches servers or their logs
          link.hash = `code=${otp}`;
          printEmail(
            email,
            "Your Account Security Reset code",
            `Your account review is complete. Set up new passkeys: ${link}\n\nOr enter this code: ${otp}\n\nIt expires in 5 minutes. You can ask for a new one on that page until ${approvedUntil.toDateString()}.`
          );
        } else {
          // Don't reveal on screen that the account exists: say so in the email instead
          printEmail(
            email,
            "You already have an account",
            "Someone tried to create an account with this email. Sign in with your passkey, or choose Lost your passkeys?"
          );
        }
      }
    }),
    passkey({
      rpID: "localhost",
      rpName: "Better Auth Quasar Playground",
      origin: APP_ORIGIN
    }),
    // Issues JWTs for getToken()
    jwt(),
    // Gives users a `role` field so hasRole() and `meta.roles` can be tried
    admin(),
    accountSecurity(securityOptions)
  ]
});

// Better Auth has no scheduler: run the account clean-up jobs every 15 minutes
setInterval(
  () => void runAccountMaintenance(auth, securityOptions),
  15 * 60 * 1000
);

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
    // Playground helper: makes a user (?email=), or every user, an admin
    const email = new URL(req.url, "http://localhost").searchParams
      .get("email")
      ?.toLowerCase();
    for (const user of db.user!)
      if (!email || user.email === email) user.role = "admin";
    res.writeHead(200).end("ok");
    return;
  }
  if (req.url === "/dev/skip-waits" && req.method === "POST") {
    // Test helper: ends the waits on every locked account now instead of in days
    for (const user of db.user!) {
      if (user.accountStatus !== "locked") continue;
      user.resetAllowedAt = new Date(Date.now() - 1000);
      user.deleteAllowedAt = new Date(Date.now() - 1000);
    }
    res.writeHead(200).end("ok");
    return;
  }
  if (req.url === "/dev/maintenance" && req.method === "POST") {
    // Test helper: runs the clean-up jobs now
    void runAccountMaintenance(auth, securityOptions).then(() =>
      res.writeHead(200).end("ok")
    );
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
