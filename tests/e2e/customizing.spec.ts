import { expect, test } from "@playwright/test";

import {
  addPasskeyDevices,
  finishSetup,
  lastPasscode,
  newEmail,
  passcodeField
} from "./helpers";

test("the ui prop and slots change the look", async ({ page }) => {
  await page.goto("/examples");
  await page.getByRole("button", { name: /Crumb/ }).click();
  const crumb = page.locator(".crumb");
  const root = crumb.locator(".ba-root");
  await expect(root).toHaveClass(/ba-root--shape-rounded/);
  await expect(root).toHaveClass(/ba-root--field-filled/);

  // The terms slot shows only when creating an account
  await expect(crumb.getByText("only email you about your orders")).toHaveCount(
    0
  );
  await crumb.getByRole("button", { name: "Create an account" }).click();
  await expect(
    crumb.getByText("only email you about your orders")
  ).toBeVisible();
});

test("logo-only social buttons share one row and keep their names", async ({
  page
}) => {
  await page.goto("/examples");
  // Social providers create accounts; they aren't a way to sign in
  await page
    .locator(".tidepool")
    .getByRole("button", { name: "Create an account" })
    .click();
  const row = page.locator(".tidepool .ba-provider-row");
  const buttons = row.getByRole("button");
  await expect(buttons).toHaveCount(3);
  for (const name of ["Google", "Microsoft", "Apple"]) {
    await expect(
      row.getByRole("button", { name: `Continue with ${name}` })
    ).toBeVisible();
  }
  // Same height, side by side
  const boxes = await Promise.all(
    [0, 1, 2].map(i => buttons.nth(i).boundingBox())
  );
  expect(new Set(boxes.map(box => Math.round(box!.y))).size).toBe(1);
  // Only the providers passed to this component
  await expect(
    page.locator(".tidepool").getByRole("button", { name: /GitHub/ })
  ).toHaveCount(0);
});

test("the footer slot can switch screens", async ({ page }) => {
  await page.goto("/examples");
  await page.getByRole("button", { name: /Harbor Health/ }).click();
  const harbor = page.locator(".harbor");
  await harbor.getByRole("button", { name: "Create your account" }).click();
  await expect(harbor.getByRole("heading", { level: 1 })).toHaveText(
    "Create your account"
  );
  await expect(harbor.getByText("Already registered?")).toBeVisible();
});

test("a layout built from the separate screens creates an account", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  const email = newEmail("custom");
  await page.goto("/examples");
  await page.getByRole("tab", { name: "Your own layout" }).click();
  const card = page.locator(".custom-sign-in");
  await card.getByRole("button", { name: "Create an account" }).click();
  await card.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await card.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(card.getByRole("heading", { level: 1 })).toHaveText(
    "Check your email"
  );
  await passcodeField(page).fill(await lastPasscode(email));
  await finishSetup(page, devices, card);

  // redirect: false keeps the user here
  await expect(
    page.getByText("Signed in from the custom layout.")
  ).toBeVisible();
  await expect(page).toHaveURL(/\/examples$/);
});
