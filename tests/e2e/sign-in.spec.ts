import { expect, test } from "@playwright/test";

import {
  emailField,
  heading,
  lastEmail,
  lastPasscode,
  newEmail,
  passcodeField,
  signInWithPasscode
} from "./helpers";

test("protected pages send signed-out users to sign in, then back", async ({
  page
}) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in\?redirect=\/account/);
  await expect(heading(page)).toHaveText("Sign in");

  await signInWithPasscode(page, newEmail("redirect"));
  await expect(heading(page)).toHaveText("Set up a passkey");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page).toHaveURL(/\/account$/);
});

test("a mistyped email is caught on the first screen", async ({ page }) => {
  await page.goto("/sign-in");
  await emailField(page).fill("pizza");
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await expect(page.getByRole("alert")).toContainText("valid email address");
  await expect(heading(page)).toHaveText("Sign in");
  await expect(emailField(page)).toBeFocused();

  // The message goes away as soon as the user fixes it
  await emailField(page).fill("pizza@example.com");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a wrong passcode shows an error and the user can try again", async ({
  page
}) => {
  const email = newEmail("wrong-code");
  await page.goto("/sign-in");
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await passcodeField(page).fill("000000");
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await expect(passcodeField(page)).toHaveValue("");

  await passcodeField(page).fill(await lastPasscode(email));
  await expect(heading(page)).toHaveText("Set up a passkey");
});

test("a link to another site after sign-in is ignored", async ({ page }) => {
  await page.goto("/sign-in?redirect=//evil.example");
  await signInWithPasscode(page, newEmail("evil"));
  await page.getByRole("button", { name: "Skip for now" }).click();
  // routes.afterSignIn in the playground
  await expect(page).toHaveURL("http://localhost:9000/account");
});

test("signed-in users who open the sign-in page move on", async ({ page }) => {
  await page.goto("/sign-in");
  await signInWithPasscode(page, newEmail("bookmark"));
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.goto("/sign-in");
  await expect(page).toHaveURL(/\/account$/);
});

test("a sign-in link can be used once", async ({ page }) => {
  const email = newEmail("link");
  await page.goto("/sign-in");
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Email me a sign-in link instead" })
    .click();
  await expect(heading(page)).toHaveText("Check your email");

  const { body: link } = await lastEmail(email);
  await page.goto(link);
  await expect(page).toHaveURL(/\/account|step=passkey-setup/);

  await page.context().clearCookies();
  await page.goto(link);
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole("alert")).toBeVisible();
});
