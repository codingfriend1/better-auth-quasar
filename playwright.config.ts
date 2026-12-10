import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the playground app and its local Better Auth server.
 * Both start automatically. Emails are read from the server's /dev/last-email helper.
 *
 *   pnpm test:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  // The auth server keeps everything in memory, so each test uses its own email address
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [["github"], ["list"], ["html", { open: "never" }]]
    : "list",
  timeout: 45_000,
  use: {
    baseURL: "http://localhost:9000",
    trace: "off",
    ...devices["Desktop Chrome"],
    launchOptions: {
      // Use a Chrome that's already installed, if you have one, instead of `playwright install`
      ...(process.env.CHROME_PATH && {
        executablePath: process.env.CHROME_PATH
      })
    }
  },
  webServer: [
    {
      command: "pnpm --filter playground exec tsx server/index.ts",
      url: "http://localhost:8787/api/auth/ok",
      reuseExistingServer: !process.env.CI
    },
    {
      command: "pnpm --filter playground exec quasar dev",
      url: "http://localhost:9000",
      env: { CI: "1" },
      timeout: 120_000,
      reuseExistingServer: !process.env.CI
    }
  ]
});
