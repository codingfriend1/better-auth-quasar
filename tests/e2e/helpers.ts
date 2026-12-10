import {
  expect,
  type BrowserContext,
  type Locator,
  type Page
} from "@playwright/test";

const SERVER = "http://localhost:8787";

/** A fresh address for each test, since the server's data is shared. */
export function newEmail(name: string) {
  return `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
}

/** The newest email the playground server "sent" to this address. */
export async function lastEmail(to: string, subject?: RegExp) {
  let email: { subject: string; body: string } | null = null;
  await expect
    .poll(async () => {
      const response = await fetch(
        `${SERVER}/dev/last-email?to=${encodeURIComponent(to)}`
      );
      email = response.ok ? await response.json() : null;
      return email && (!subject || subject.test(email.subject)) ? email : null;
    })
    .not.toBeNull();
  return email!;
}

/** The code from the newest sign-up or change-email email. */
export async function lastPasscode(to: string) {
  const email = await lastEmail(to, /Passcode/);
  return email.body;
}

/** The code from the newest account recovery email. */
export async function lastRecoveryCode(to: string) {
  const email = await lastEmail(to, /Account recovery code/);
  return email.subject.match(/\d{6}/)![0];
}

/** POSTs to one of the playground server's /dev helpers. */
export async function devHelper(path: string) {
  const response = await fetch(`${SERVER}/dev/${path}`, { method: "POST" });
  expect(response.ok).toBe(true);
}

export const emailField = (page: Page) =>
  page.getByRole("textbox", { name: "Email", exact: true });
export const passcodeField = (page: Page) =>
  page.getByRole("textbox", { name: "Code", exact: true });
export const heading = (scope: Page | Locator) =>
  scope.getByRole("heading", { level: 1 });

export interface PasskeyDevice {
  /** Let this device answer the next passkey prompt (or stop answering). */
  confirmNext: (enabled: boolean) => Promise<unknown>;
}

/**
 * Virtual passkey devices (like Touch ID, or a security key) for this browser.
 * Each answers prompts only after `confirmNext(true)`: real users pick a passkey
 * themselves, and email-field autofill mustn't sign in on its own.
 * A device can hold one passkey per account, so the backup key needs a second device.
 */
export async function addPasskeyDevices(
  context: BrowserContext,
  page: Page,
  count = 2
): Promise<PasskeyDevice[]> {
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const devices: PasskeyDevice[] = [];
  for (let i = 0; i < count; i++) {
    const { authenticatorId } = await cdp.send(
      "WebAuthn.addVirtualAuthenticator",
      {
        options: {
          protocol: "ctap2",
          transport: "usb",
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          automaticPresenceSimulation: false
        }
      }
    );
    devices.push({
      confirmNext: (enabled: boolean) =>
        cdp.send("WebAuthn.setAutomaticPresenceSimulation", {
          authenticatorId,
          enabled
        })
    });
  }
  return devices;
}

/** Runs a passkey prompt answered by one device. */
export async function withDevice(
  device: PasskeyDevice,
  action: () => Promise<unknown>
) {
  await device.confirmNext(true);
  await action();
  await device.confirmNext(false);
}

/** Types the email on the create account screen and enters the emailed code. */
export async function verifyNewEmail(page: Page, email: string) {
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Check your email");
  await passcodeField(page).fill(await lastPasscode(email));
}

/**
 * From "Create your passkey" to the end of setup: passkey, backup key, backup code.
 * Returns the backup code.
 */
export async function finishSetup(
  page: Page,
  [passkey, backupKey]: PasskeyDevice[],
  /** Where the screens are, when the page has other headings. */
  scope: Page | Locator = page
) {
  await expect(heading(scope)).toHaveText("Create your passkey");
  await withDevice(passkey!, async () => {
    await page.getByRole("button", { name: "Create passkey" }).click();
    await expect(heading(scope)).toHaveText("Name this passkey");
  });
  await page.getByRole("textbox", { name: "Name" }).fill("Laptop");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(heading(scope)).toHaveText("Add your backup key");
  await withDevice(backupKey!, async () => {
    await page.getByRole("button", { name: "Add backup key" }).click();
    await expect(heading(scope)).toHaveText("Name your backup key");
  });
  await page.getByRole("textbox", { name: "Name" }).fill("YubiKey");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(heading(scope)).toHaveText("Write down your backup code");
  const code = (await page.getByTestId("backup-code").textContent())!.trim();
  expect(code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
  await page.getByText("I have written down my backup code").click();
  await page.getByRole("button", { name: "Finish" }).click();
  return code;
}

/** Creates a complete account from the sign-up page. Returns the backup code. */
export async function signUp(
  page: Page,
  devices: PasskeyDevice[],
  email: string,
  path = "/sign-up"
) {
  await page.goto(path);
  await verifyNewEmail(page, email);
  return finishSetup(page, devices);
}

/** Creates an account and opens the account page. */
export async function signUpAndOpenAccount(
  page: Page,
  devices: PasskeyDevice[],
  email: string
) {
  const backupCode = await signUp(
    page,
    devices,
    email,
    "/sign-up?redirect=/account"
  );
  await expect(page).toHaveURL(/\/account$/);
  await expect(heading(page)).toHaveText("Account");
  return backupCode;
}

/** Signs in with a passkey from the sign-in screen. */
export async function signInWithPasskey(page: Page, device: PasskeyDevice) {
  await withDevice(device, async () => {
    await page.getByRole("button", { name: "Sign in with a passkey" }).click();
    await expect(page).not.toHaveURL(/\/sign-in/);
  });
}
