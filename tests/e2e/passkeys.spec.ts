import { expect, test } from "@playwright/test";

import {
  addPasskeyDevices,
  newEmail,
  signUpAndOpenAccount,
  withDevice
} from "./helpers";

test("rename passkeys, and keep two at all times", async ({
  context,
  page
}) => {
  const [laptop, yubikey, phone, tablet] = await addPasskeyDevices(
    context,
    page,
    4
  );
  await signUpAndOpenAccount(page, [laptop!, yubikey!], newEmail("keys"));
  const names = page.locator(".ba-list__name");
  await expect(names).toHaveText(["YubiKey", "Laptop"]);

  // Rename
  await page.getByRole("button", { name: "Rename Laptop" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Work laptop");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(names).toHaveText(["YubiKey", "Work laptop"]);

  // With two left, removing one asks for a replacement first. Keeping it changes nothing.
  await page.getByRole("button", { name: "Remove YubiKey" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Create a new passkey first");
  await dialog.getByRole("button", { name: "Keep this passkey" }).click();
  await expect(names).toHaveCount(2);

  // Replace: the new passkey is created, then the old one goes, then the new one is named
  await page.getByRole("button", { name: "Remove YubiKey" }).click();
  const rename = page.getByRole("dialog").filter({ hasText: "Rename passkey" });
  await withDevice(phone!, async () => {
    await dialog.getByRole("button", { name: "Create new passkey" }).click();
    await expect(rename).toBeVisible();
  });
  await rename.getByRole("textbox", { name: "Name" }).fill("Phone");
  await rename.getByRole("button", { name: "Save" }).click();
  await expect(names).toHaveText(["Phone", "Work laptop"]);

  // With three, one can simply be removed
  await withDevice(tablet!, async () => {
    await page.getByRole("button", { name: "Add passkey" }).click();
    await expect(rename).toBeVisible();
  });
  await rename.getByRole("textbox", { name: "Name" }).fill("Tablet");
  await rename.getByRole("button", { name: "Save" }).click();
  await expect(names).toHaveCount(3);
  await page.getByRole("button", { name: "Remove Tablet" }).click();
  await page
    .getByRole("button", { name: "Remove passkey", exact: true })
    .click();
  await expect(names).toHaveText(["Phone", "Work laptop"]);
});
