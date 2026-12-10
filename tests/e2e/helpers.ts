import { expect, type BrowserContext, type Page } from "@playwright/test";

/** A fresh address for each test, since the server's data is shared. */
export function newEmail(name: string) {
  return `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
}

/** The newest email the playground server "sent" to this address. */
export async function lastEmail(to: string) {
  let email: { subject: string; body: string } | null = null;
  await expect
    .poll(async () => {
      const response = await fetch(
        `http://localhost:8787/dev/last-email?to=${encodeURIComponent(to)}`
      );
      email = response.ok ? await response.json() : null;
      return email;
    })
    .not.toBeNull();
  return email!;
}

export async function lastPasscode(to: string) {
  const email = await lastEmail(to);
  expect(email.subject).toMatch(/Passcode/);
  return email.body;
}

export const emailField = (page: Page) =>
  page.getByRole("textbox", { name: "Email", exact: true });
export const passcodeField = (page: Page) =>
  page.getByRole("textbox", { name: "Passcode" });
export const heading = (page: Page) => page.getByRole("heading", { level: 1 });

/** Types the email, continues, and enters the emailed passcode. */
export async function signInWithPasscode(
  page: Page,
  email: string,
  button = "Continue"
) {
  await emailField(page).fill(email);
  await page.getByRole("button", { name: button, exact: true }).click();
  await expect(heading(page)).toHaveText("Enter your passcode");
  await passcodeField(page).fill(await lastPasscode(email));
}

/** Signs in a new user and skips the passkey offer, ending on the account page. */
export async function signUpAndOpenAccount(page: Page, email: string) {
  await page.goto("/account");
  await signInWithPasscode(page, email);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(heading(page)).toHaveText("Account");
}

/**
 * A virtual passkey device (like Touch ID) for this browser.
 * Call `confirmNext(true)` before clicking a passkey button: real users pick a passkey
 * themselves, so it stays off otherwise and email-field autofill doesn't sign in on its own.
 */
export async function addPasskeyDevice(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send(
    "WebAuthn.addVirtualAuthenticator",
    {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: false
      }
    }
  );
  return {
    confirmNext: (enabled: boolean) =>
      cdp.send("WebAuthn.setAutomaticPresenceSimulation", {
        authenticatorId,
        enabled
      })
  };
}
