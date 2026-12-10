import { expect, test, type Browser } from "@playwright/test";

import {
  addPasskeyDevices,
  devHelper,
  emailField,
  finishSetup,
  heading,
  lastEmail,
  newEmail,
  passcodeField,
  signInWithPasskey,
  signUp
} from "./helpers";

/** A signed-in support team member on the review page. */
async function openReviewPage(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = newEmail("support");
  await signUp(page, await addPasskeyDevices(context, page), email);
  await devHelper(`make-admin?email=${encodeURIComponent(email)}`);
  await page.goto("/admin");
  return { context, page };
}

/** Support removes every passkey from the account, right away. */
async function lockAccount(
  admin: Awaited<ReturnType<typeof openReviewPage>>["page"],
  email: string
) {
  await admin.getByRole("textbox", { name: "Email" }).fill(email);
  await admin.getByRole("button", { name: "Remove passkeys" }).click();
  await admin
    .getByRole("dialog")
    .getByRole("button", { name: "Remove passkeys" })
    .click();
  await expect(admin.getByRole("status")).toContainText(
    `passkeys of ${email} were removed`
  );
  expect((await lastEmail(email)).subject).toMatch(/removed the passkeys/);
  return admin.getByTestId("locked-account").filter({ hasText: email });
}

test("lost passkeys: support removes them, waits, then emails a reset code", async ({
  browser
}) => {
  const userContext = await browser.newContext();
  const page = await userContext.newPage();
  const lost = await addPasskeyDevices(userContext, page);
  const email = newEmail("lost");
  await signUp(page, lost, email);
  await page.getByRole("button", { name: "Sign out" }).click();

  // Lost your passkeys? points to the support team
  await page.getByRole("button", { name: "Lost your passkeys?" }).click();
  await expect(heading(page)).toHaveText("Lost your passkeys?");
  await expect(page.getByText("support@example.com")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Email support" })
  ).toHaveAttribute("href", /^mailto:support@example\.com\?subject=/);

  // Support removes the passkeys now; the reset code has to wait
  const { context: adminContext, page: admin } = await openReviewPage(browser);
  const row = await lockAccount(admin, email);
  await expect(
    row.getByRole("button", { name: "Send reset code" })
  ).toBeDisabled();
  await expect(
    row.getByRole("button", { name: "Delete account" })
  ).toBeDisabled();

  // The old passkeys stop working at once
  await page.getByRole("button", { name: "Back to sign in" }).click();
  await lost[0]!.confirmNext(true);
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await lost[0]!.confirmNext(false);

  // After the wait, support sends the reset code
  await devHelper("skip-waits");
  await admin.reload();
  await row.getByRole("button", { name: "Send reset code" }).click();
  await expect(admin.getByRole("status")).toContainText(
    `reset code was emailed to ${email}`
  );

  // Typed by hand: I have a reset code → email → code
  const resetEmail = await lastEmail(email, /Account Security Reset/);
  const code = resetEmail.body.match(/enter this code: (\d{6})/)![1]!;
  await page.getByRole("button", { name: "Lost your passkeys?" }).click();
  await page.getByRole("button", { name: "I have a reset code" }).click();
  await expect(heading(page)).toHaveText("Set up new passkeys");
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Enter your reset code");
  await passcodeField(page).fill(code);
  const newDevices = await addPasskeyDevices(userContext, page);
  await finishSetup(page, newDevices);
  await expect(page).toHaveURL(/\/account$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await signInWithPasskey(page, newDevices[0]!);
  await admin.reload();
  await expect(
    admin.getByTestId("locked-account").filter({ hasText: email })
  ).toHaveCount(0);

  await userContext.close();
  await adminContext.close();
});

test("the reset email's link fills in the code", async ({ browser }) => {
  const userContext = await browser.newContext();
  const page = await userContext.newPage();
  const email = newEmail("link");
  await signUp(page, await addPasskeyDevices(userContext, page), email);
  await page.getByRole("button", { name: "Sign out" }).click();

  const { context: adminContext, page: admin } = await openReviewPage(browser);
  const row = await lockAccount(admin, email);
  await devHelper("skip-waits");
  await admin.reload();
  await row.getByRole("button", { name: "Send reset code" }).click();
  await expect(row).toContainText("Reset code sent");

  const resetEmail = await lastEmail(email, /Account Security Reset/);
  const link = resetEmail.body.match(/https?:\/\/\S+/)![0];
  await page.goto(link);
  await finishSetup(page, await addPasskeyDevices(userContext, page));
  await expect(page).toHaveURL(/\/account$/);

  await userContext.close();
  await adminContext.close();
});

test("emailed codes don't sign in to a locked account before approval", async ({
  browser
}) => {
  const userContext = await browser.newContext();
  const page = await userContext.newPage();
  const email = newEmail("early");
  await signUp(page, await addPasskeyDevices(userContext, page), email);
  await page.getByRole("button", { name: "Sign out" }).click();

  const { context: adminContext, page: admin } = await openReviewPage(browser);
  await lockAccount(admin, email);

  // Asking for a code just sends the "you already have an account" note
  await page.goto("/sign-up");
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(heading(page)).toHaveText("Check your email");
  expect((await lastEmail(email)).subject).toMatch(/already have an account/);

  await userContext.close();
  await adminContext.close();
});

test("support deletes a locked account only after its wait", async ({
  browser
}) => {
  const userContext = await browser.newContext();
  const page = await userContext.newPage();
  const email = newEmail("deleted");
  await signUp(page, await addPasskeyDevices(userContext, page), email);

  const { context: adminContext, page: admin } = await openReviewPage(browser);
  const row = await lockAccount(admin, email);
  await devHelper("skip-waits");
  await admin.reload();
  await row.getByRole("button", { name: "Delete account" }).click();
  await admin
    .getByRole("dialog")
    .getByRole("button", { name: "Delete account" })
    .click();
  await expect(admin.getByRole("status")).toContainText(
    `account of ${email} was deleted`
  );
  await expect(row).toHaveCount(0);
  expect((await lastEmail(email)).subject).toMatch(/was deleted/);

  await userContext.close();
  await adminContext.close();
});
