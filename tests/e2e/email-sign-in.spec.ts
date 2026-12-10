import { expect, test, type Page } from "@playwright/test";

import {
  addPasskeyDevice,
  emailField,
  heading,
  lastEmail,
  newEmail,
  passcodeField,
  signInWithPasscode,
  signUpAndOpenAccount
} from "./helpers";

const emailSwitch = (page: Page) =>
  page.getByRole("switch", {
    name: "Allow one-time passcodes sent to your email"
  });

async function turnOffEmailPasscodes(page: Page) {
  await expect(emailSwitch(page)).toHaveAttribute("aria-checked", "true");
  await emailSwitch(page).click();
  await page.getByRole("button", { name: "Turn off", exact: true }).click();
}

test("turn off email passcodes, then support turns them back on", async ({
  browser,
  context,
  page
}) => {
  const device = await addPasskeyDevice(context, page);
  const email = newEmail("passkeyonly");

  // Create an account with a passkey
  await page.goto("/sign-in");
  await signInWithPasscode(page, email);
  await device.confirmNext(true);
  await page.getByRole("button", { name: "Create passkey" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await device.confirmNext(false);

  // Turn off email passcodes
  await turnOffEmailPasscodes(page);
  await expect(page.getByRole("status")).toContainText(
    "Email passcodes are off"
  );
  await expect(emailSwitch(page)).toHaveAttribute("aria-checked", "false");

  // The only passkey can't be removed now
  await page.getByRole("button", { name: /^Remove/ }).click();
  await page
    .getByRole("button", { name: "Remove passkey", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "only passkey"
  );
  await page.keyboard.press("Escape");

  // Signing in looks the same as for any account: nothing on screen shows the setting
  await page.getByRole("button", { name: "Sign out" }).click();
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Choose how to sign in");
  await page.getByRole("button", { name: "Use passcode" }).click();
  await expect(heading(page)).toHaveText("Enter your passcode");
  // The email explains how to reach support instead of holding a code
  await expect
    .poll(async () => (await lastEmail(email)).subject)
    .toMatch(/turned off/);

  // Another device sees the usual passcode screen too
  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await other.goto("/sign-in");
  await emailField(other).fill(email);
  await other.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(other)).toHaveText("Enter your passcode");
  await otherContext.close();

  // Support confirms it's the owner and turns passcodes back on
  const supportContext = await browser.newContext();
  const support = await supportContext.newPage();
  const supportEmail = newEmail("support");
  await signUpAndOpenAccount(support, supportEmail);
  await fetch(
    `http://localhost:8787/dev/make-admin?email=${encodeURIComponent(supportEmail)}`,
    { method: "POST" }
  );
  await support.goto("/admin");
  await support.getByRole("textbox", { name: "Customer email" }).fill(email);
  await support.getByRole("button", { name: "Turn passcodes back on" }).click();
  await expect(support.getByRole("status")).toContainText("on again");
  await supportContext.close();

  // Now a passcode works again
  await page.getByRole("button", { name: "Use a different email" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Use passcode" }).click();
  await expect(heading(page)).toHaveText("Enter your passcode");
  await expect
    .poll(async () => (await lastEmail(email)).subject)
    .toMatch(/Passcode/);
  await passcodeField(page).fill((await lastEmail(email)).body);
  await expect(page).toHaveURL(/\/account$/);
  await expect(emailSwitch(page)).toHaveAttribute("aria-checked", "true");
});

test("turning off email passcodes needs a passkey", async ({ page }) => {
  await signUpAndOpenAccount(page, newEmail("nopasskey"));
  await turnOffEmailPasscodes(page);
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Add a passkey before turning off email passcodes"
  );
});
