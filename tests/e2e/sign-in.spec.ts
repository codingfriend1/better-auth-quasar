import { expect, test } from "@playwright/test";

import {
  addPasskeyDevices,
  emailField,
  heading,
  lastEmail,
  lastPasscode,
  newEmail,
  passcodeField,
  signInWithPasskey,
  signUp,
  verifyNewEmail,
  finishSetup
} from "./helpers";

test("sign-in offers only a passkey or account recovery", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in\?redirect=\/account/);
  await expect(heading(page)).toHaveText("Sign in");
  await expect(
    page.getByRole("button", { name: "Sign in with a passkey" })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Lost your passkeys?" })
  ).toBeVisible();
  // No email field and no passcode or social options
  await expect(emailField(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Continue with/ })).toHaveCount(
    0
  );
});

test("sign up with two passkeys and a backup code, then sign in with either", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  const email = newEmail("signup");
  await signUp(page, devices, email);
  // routes.afterSignIn in the playground
  await expect(page).toHaveURL("http://localhost:9000/account");
  await expect(page.locator(".ba-list__name")).toHaveText([
    "YubiKey",
    "Laptop"
  ]);

  // The main passkey
  await page.getByRole("button", { name: "Sign out" }).click();
  await signInWithPasskey(page, devices[0]!);
  await expect(page).toHaveURL(/\/account$/);

  // The backup key
  await page.getByRole("button", { name: "Sign out" }).click();
  await signInWithPasskey(page, devices[1]!);
  await expect(page).toHaveURL(/\/account$/);
});

test("the account isn't usable until setup is finished", async ({
  context,
  page
}) => {
  const [passkey] = await addPasskeyDevices(context, page, 1);
  await page.goto("/sign-up");
  await verifyNewEmail(page, newEmail("unfinished"));
  await expect(heading(page)).toHaveText("Create your passkey");
  await passkey!.confirmNext(true);
  await page.getByRole("button", { name: "Create passkey" }).click();
  await expect(heading(page)).toHaveText("Name this passkey");
  await passkey!.confirmNext(false);

  // Protected pages send the user back to finish setting up
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(heading(page)).toHaveText("Add your backup key");
});

test("a mistyped email is caught on the create account screen", async ({
  page
}) => {
  await page.goto("/sign-up");
  await emailField(page).fill("pizza");
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await expect(page.getByRole("alert")).toContainText("valid email address");
  await expect(heading(page)).toHaveText("Create your account");
  await expect(emailField(page)).toBeFocused();

  // The message goes away as soon as the user fixes it
  await emailField(page).fill("pizza@example.com");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a wrong email code shows an error and the user can try again", async ({
  context,
  page
}) => {
  await addPasskeyDevices(context, page, 1);
  const email = newEmail("wrong-code");
  await page.goto("/sign-up");
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await passcodeField(page).fill("000000");
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await expect(passcodeField(page)).toHaveValue("");

  await passcodeField(page).fill(await lastPasscode(email));
  await expect(heading(page)).toHaveText("Create your passkey");
});

test("an email that already has an account can't sign in with a code", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  const email = newEmail("existing");
  await signUp(page, devices, email);
  await page.getByRole("button", { name: "Sign out" }).click();

  // The screen looks the same; the email explains instead of sending a code
  await page.goto("/sign-up");
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Check your email");
  const sent = await lastEmail(email, /already have an account/);
  expect(sent.body).toContain("Sign in with your passkey");

  await passcodeField(page).fill("123456");
  await expect(page.getByRole("alert")).toContainText("incorrect");
});

test("a link to another site after sign-in is ignored", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  await signUp(
    page,
    devices,
    newEmail("evil"),
    "/sign-up?redirect=//evil.example"
  );
  await expect(page).toHaveURL("http://localhost:9000/account");
});

test("signed-in users who open the sign-in page move on", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  await signUp(page, devices, newEmail("bookmark"));
  await page.goto("/sign-in");
  await expect(page).toHaveURL(/\/account$/);
});

test("a refresh in the middle of setup picks up where it stopped", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  await page.goto("/sign-up");
  await verifyNewEmail(page, newEmail("refresh"));
  await expect(heading(page)).toHaveText("Create your passkey");
  await page.reload();
  await finishSetup(page, devices);
  await expect(page).toHaveURL(/\/account$/);
});
