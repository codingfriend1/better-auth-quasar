import { expect, test } from "@playwright/test";

import { lastPasscode, newEmail, passcodeField } from "./helpers";

test("the ui prop and slots change the look", async ({ page }) => {
  await page.goto("/examples");
  const root = page.locator(".ba-root").first();
  await expect(root).toHaveClass(/ba-root--shape-rounded/);
  await expect(root).toHaveClass(/ba-root--field-filled/);
  await expect(page.getByText("Acme Notes")).toBeVisible();

  // The terms slot shows only when creating an account
  await expect(page.getByText("By creating an account")).toHaveCount(0);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText("By creating an account")).toBeVisible();
});

test("a layout built from the separate screens signs in", async ({ page }) => {
  const email = newEmail("custom");
  await page.goto("/examples");
  await page.getByRole("tab", { name: "Your own layout" }).click();
  const card = page.locator(".custom-sign-in");
  await card.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await card.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(card.getByRole("heading", { level: 1 })).toHaveText(
    "Enter your passcode"
  );
  await passcodeField(page).fill(await lastPasscode(email));
  await page.getByRole("button", { name: "Skip for now" }).click();

  // redirect: false keeps the user here
  await expect(
    page.getByText("Signed in from the custom layout.")
  ).toBeVisible();
  await expect(page).toHaveURL(/\/examples$/);
});
