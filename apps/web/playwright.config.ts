import { defineConfig, devices } from "@playwright/test";

const containerPort = process.env.CONTAINER_PORT;
const baseURL = "http://127.0.0.1:" + (containerPort || "4173");

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : 2,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: "list",
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    baseURL,

    /* Keep a diagnostic trace only on failure. */
    trace: "retain-on-failure",
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },

    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
  webServer: containerPort
    ? undefined
    : {
        command: "pnpm run preview",
        url: baseURL + "/healthz",
        reuseExistingServer: false,
      },
});
