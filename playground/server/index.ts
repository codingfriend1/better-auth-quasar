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
  jwks: [],
  backupCode: [],
  recoveryRequest: []
};

/** Every "sent" email, newest last. Read by the automated tests through /dev/last-email. */
const outbox: { to: string; subject: string; body: string }[] = [];

function printEmail(to: string, subject: string, body: string) {
  outbox.push({ to: to.toLowerCase(), subject, body });
  console.log(`\n✉️  To: ${to}\n   ${subject}\n   ${body}\n`);
}

const securityOptions: AccountSecurityOptions = {
  appURL: APP_ORIGIN,
  codePepper: "playground-pepper-not-for-production-use",
  sendEmail: ({ to, subject, text }) => printEmail(to, subject, text),
  // Tests approve requests right away; real apps keep the default of 7 days
  reviewDelayDays: Number(process.env.REVIEW_DELAY_DAYS ?? 7)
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
        if (
          type === "sign-in" &&
          existing &&
          existing.accountStatus !== "pending"
        ) {
          // Don't reveal on screen that the account exists: say so in the email instead
          printEmail(
            email,
            "You already have an account",
            "Someone tried to create an account with this email. Sign in with your passkey, or choose Lost your passkeys?"
          );
          return;
        }
        printEmail(email, `Passcode (${type})`, otp);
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
  if (req.url === "/dev/reviewable" && req.method === "POST") {
    // Test helper: lets every recovery request be reviewed now instead of in 7 days
    for (const request of db.recoveryRequest!)
      request.reviewableAt = new Date(Date.now() - 1000);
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
