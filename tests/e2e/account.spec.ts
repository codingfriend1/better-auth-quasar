import { expect, test } from "@playwright/test";

import {
  lastPasscode,
  newEmail,
  passcodeField,
  signUpAndOpenAccount
} from "./helpers";

test("change email address with a passcode sent to the new address", async ({
  page
}) => {
  await signUpAndOpenAccount(page, newEmail("old"));
  const newAddress = newEmail("new");

  await page.getByRole("button", { name: "Change email address" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "New email" }).fill(newAddress);
  await dialog.getByRole("button", { name: "Send verification code" }).click();
  await expect(dialog.getByText(newAddress)).toBeVisible();
  await passcodeField(page).fill(await lastPasscode(newAddress));

  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(
    `changed to ${newAddress}`
  );
  await expect(page.locator(".ba-account-email")).toHaveText(newAddress);
});

test("request a data download", async ({ page }) => {
  await signUpAndOpenAccount(page, newEmail("export"));
  await page.getByRole("button", { name: "Download your data" }).click();
  await page.getByRole("button", { name: "Request download" }).click();
  await expect(page.getByRole("status")).toContainText("Request received");
});

test("delete the account", async ({ page }) => {
  await signUpAndOpenAccount(page, newEmail("delete"));
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByRole("button", { name: "Yes, delete account" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in\?redirect=/);
});

test("pages that need a role turn away users without it", async ({ page }) => {
  await signUpAndOpenAccount(page, newEmail("role"));
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
});
