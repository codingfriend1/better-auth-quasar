import { expect, test } from "@playwright/test";

import {
  addPasskeyDevice,
  emailField,
  heading,
  newEmail,
  signInWithPasscode
} from "./helpers";

test("create a passkey, sign in with it, rename it and remove it", async ({
  context,
  page
}) => {
  const device = await addPasskeyDevice(context, page);
  const email = newEmail("passkey");

  // New user: offered a passkey right after the first sign-in
  await page.goto("/sign-up");
  await signInWithPasscode(page, email, "Create account");
  await device.confirmNext(true);
  await page.getByRole("button", { name: "Create passkey" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await device.confirmNext(false);
  await expect(page.locator(".ba-list__item")).toHaveCount(1);

  // Rename
  await page.getByRole("button", { name: /^Rename/ }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Work laptop");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".ba-list__name")).toHaveText("Work laptop");

  // Returning user on this device: asked which way to sign in
  await page.getByRole("button", { name: "Sign out" }).click();
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Choose how to sign in");
  await device.confirmNext(true);
  await page.getByRole("button", { name: "Use passkey" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await device.confirmNext(false);

  // Remove the only passkey: the passkey choice is no longer offered
  await page.getByRole("button", { name: /^Remove/ }).click();
  await page
    .getByRole("button", { name: "Remove passkey", exact: true })
    .click();
  await expect(
    page.getByText("You don't have any passkeys yet.")
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Enter your passcode");
});
