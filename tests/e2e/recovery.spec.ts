import { expect, test, type Page } from "@playwright/test";

import {
  addPasskeyDevices,
  devHelper,
  emailField,
  finishSetup,
  heading,
  lastEmail,
  lastRecoveryCode,
  newEmail,
  passcodeField,
  signInWithPasskey,
  signUp
} from "./helpers";

/** Lost your passkeys? → email → emailed code. Ends on "Enter your backup code". */
async function startRecovery(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Lost your passkeys?" }).click();
  await expect(heading(page)).toHaveText("Recover your account");
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Check your email");
  await passcodeField(page).fill(await lastRecoveryCode(email));
  await expect(heading(page)).toHaveText("Enter your backup code");
}

const backupCodeField = (page: Page) =>
  page.getByRole("textbox", { name: "Backup code" });

test("recover an account: backup code, review, reset code, new passkeys", async ({
  browser
}) => {
  // The user, on a phone that later goes missing
  const userContext = await browser.newContext();
  const page = await userContext.newPage();
  const lost = await addPasskeyDevices(userContext, page);
  const email = newEmail("lost");
  const backupCode = await signUp(page, lost, email);
  await page.getByRole("button", { name: "Sign out" }).click();

  // Lost both passkeys: email code, then the backup code
  await startRecovery(page, email);
  await backupCodeField(page).fill(backupCode.toLowerCase().replace(/-/g, " "));
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Request received");
  await expect(page.getByText("a team member will review")).toBeVisible();
  expect((await lastEmail(email)).subject).toMatch(/recovery request/);

  // A team member reviews it once the wait is over
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  const adminEmail = newEmail("admin");
  const adminDevices = await addPasskeyDevices(adminContext, admin);
  await signUp(admin, adminDevices, adminEmail);
  await devHelper(`make-admin?email=${encodeURIComponent(adminEmail)}`);
  await devHelper("reviewable");
  await admin.goto("/admin");
  const request = admin
    .getByTestId("recovery-request")
    .filter({ hasText: email });
  await request.getByRole("button", { name: "Approve" }).click();
  await expect(request).toContainText("reset code sent");

  // The emailed link fills in the reset code; the old passkeys stop working
  const resetEmail = await lastEmail(email, /Account Security Reset/);
  const link = resetEmail.body.match(/https?:\/\/\S+/)![0];
  const newDevices = await addPasskeyDevices(userContext, page);
  await page.goto(link);
  await expect(heading(page)).toHaveText(
    "Enter your Account Security Reset code"
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const newBackupCode = await finishSetup(page, newDevices);
  expect(newBackupCode).not.toBe(backupCode);
  await expect(page).toHaveURL(/\/account$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await lost[0]!.confirmNext(true);
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await lost[0]!.confirmNext(false);
  await signInWithPasskey(page, newDevices[0]!);

  await userContext.close();
  await adminContext.close();
});

test("signing in with a passkey cancels a recovery request", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  const email = newEmail("found");
  const backupCode = await signUp(page, devices, email);
  await page.getByRole("button", { name: "Sign out" }).click();

  await startRecovery(page, email);
  await backupCodeField(page).fill(backupCode);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Request received");
  await page.getByRole("button", { name: "Done" }).click();

  // Found the phone after all
  await signInWithPasskey(page, devices[0]!);
  expect((await lastEmail(email)).subject).toMatch(
    /stopped your account recovery/
  );
});

test("without the backup code, the user chooses what happens to the account", async ({
  context,
  page
}) => {
  const devices = await addPasskeyDevices(context, page);
  const email = newEmail("nocode");
  await signUp(page, devices, email);
  await page.getByRole("button", { name: "Sign out" }).click();

  await startRecovery(page, email);
  await backupCodeField(page).fill("AAAA-BBBB-CCCC-DDDD");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("doesn't match");

  await page
    .getByRole("button", { name: "I don't have my backup code" })
    .click();
  await expect(heading(page)).toHaveText("We couldn't recover your account");
  await page.getByRole("button", { name: "Do nothing" }).click();
  await expect(page.getByRole("status")).toContainText(
    "deleted automatically on"
  );

  await page.getByRole("button", { name: "Delete my account now" }).click();
  await page.getByRole("button", { name: "Yes, delete my account" }).click();
  await expect(page.getByRole("status")).toContainText("were deleted");
  expect((await lastEmail(email)).subject).toMatch(/was deleted/);
});

test("a team member can reset an account that has no way to sign in", async ({
  browser
}) => {
  const userContext = await browser.newContext();
  const page = await userContext.newPage();
  const devices = await addPasskeyDevices(userContext, page);
  const email = newEmail("migrated");
  await signUp(page, devices, email);
  await page.getByRole("button", { name: "Sign out" }).click();

  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  const adminEmail = newEmail("support");
  await signUp(admin, await addPasskeyDevices(adminContext, admin), adminEmail);
  await devHelper(`make-admin?email=${encodeURIComponent(adminEmail)}`);
  await admin.goto("/admin");
  await admin.getByRole("textbox", { name: "Email" }).fill(email);
  await admin
    .getByRole("button", { name: "Reset passkeys and send code" })
    .click();
  await expect(admin.getByRole("status")).toContainText(email);

  // Typed by hand this time: Lost your passkeys? → I have a reset code
  const resetEmail = await lastEmail(email, /Account Security Reset/);
  const code = resetEmail.body.match(/code: ([A-Z0-9-]+)/)![1]!;
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Lost your passkeys?" }).click();
  await page
    .getByRole("button", { name: "I have an Account Security Reset code" })
    .click();
  await expect(heading(page)).toHaveText(
    "Enter your Account Security Reset code"
  );
  await emailField(page).fill(email);
  await page.getByRole("textbox", { name: "Reset code" }).fill(code);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await finishSetup(page, await addPasskeyDevices(userContext, page));
  await expect(page).toHaveURL(/\/account$/);

  await userContext.close();
  await adminContext.close();
});
