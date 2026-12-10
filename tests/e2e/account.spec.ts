import { expect, test } from "@playwright/test";

import {
  addPasskeyDevices,
  lastPasscode,
  newEmail,
  passcodeField,
  signUpAndOpenAccount,
  withDevice
} from "./helpers";

test("change email: a passkey first, then a code sent to the new address", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  await signUpAndOpenAccount(page, devices, newEmail("old"));
  const newAddress = newEmail("new");

  await page.getByRole("button", { name: "Change email address" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox", { name: "New email" })).toHaveCount(
    0
  );
  await withDevice(devices[0]!, async () => {
    await dialog.getByRole("button", { name: "Confirm with passkey" }).click();
    await expect(
      dialog.getByRole("textbox", { name: "New email" })
    ).toBeVisible();
  });
  await dialog.getByRole("textbox", { name: "New email" }).fill(newAddress);
  await dialog.getByRole("button", { name: "Send code" }).click();
  await expect(dialog.getByText(newAddress)).toBeVisible();
  await passcodeField(page).fill(await lastPasscode(newAddress));

  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(
    `changed to ${newAddress}`
  );
  await expect(page.locator(".ba-account-email")).toHaveText(newAddress);
});

test("create a new backup code after a passkey check", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  const oldCode = await signUpAndOpenAccount(page, devices, newEmail("code"));

  await page.getByRole("button", { name: "Create a new backup code" }).click();
  const dialog = page.getByRole("dialog");
  await withDevice(devices[1]!, async () => {
    await dialog.getByRole("button", { name: "Confirm with passkey" }).click();
    await expect(dialog.getByTestId("backup-code")).toBeVisible();
  });
  const newCode = (await dialog
    .getByTestId("backup-code")
    .textContent())!.trim();
  expect(newCode).not.toBe(oldCode);
  await dialog.getByText("I have written down my backup code").click();
  await dialog.getByRole("button", { name: "Finish" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(
    "old one no longer works"
  );
});

test("request a data download", async ({ context, page }) => {
  const devices = await addPasskeyDevices(context, page);
  await signUpAndOpenAccount(page, devices, newEmail("export"));
  await page.getByRole("button", { name: "Download your data" }).click();
  await page.getByRole("button", { name: "Request download" }).click();
  await expect(page.getByRole("status")).toContainText("Request received");
});

test("delete the account now, after a passkey check", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  await signUpAndOpenAccount(page, devices, newEmail("delete"));
  await page.getByRole("button", { name: "Delete account" }).click();
  await withDevice(devices[0]!, async () => {
    await page.getByRole("button", { name: "Delete now" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
  });
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in\?redirect=/);
});

test("delete the account on a chosen date, then change your mind", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  await signUpAndOpenAccount(page, devices, newEmail("later"));
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog");
  const inAMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await dialog.getByLabel("Date").fill(inAMonth.toISOString().slice(0, 10));
  await withDevice(devices[0]!, async () => {
    await dialog.getByRole("button", { name: "Delete on this date" }).click();
    await expect(dialog).toHaveCount(0);
  });
  await expect(page.locator(".ba-banner")).toContainText(
    String(inAMonth.getFullYear())
  );

  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(page.locator(".ba-banner")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("will not be deleted");
});

test("pages that need a role turn away users without it", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  await signUpAndOpenAccount(page, devices, newEmail("role"));
  await page.goto("/admin");
  // routes.noAccess in the playground
  await expect(page).toHaveURL("http://localhost:9000/");
});
