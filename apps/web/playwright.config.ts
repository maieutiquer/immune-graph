import { defineConfig } from "@playwright/test";

const containerPort = process.env.CONTAINER_PORT;
// Chrome accepts localhost as a WebAuthn relying party but rejects IP addresses.
const port =
  containerPort ||
  (process.env.BETTER_AUTH_URL && new URL(process.env.BETTER_AUTH_URL).port) ||
  "4173";
const baseURL = "http://localhost:" + port;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 2,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chrome",
      use: { channel: "chrome", viewport: { width: 1280, height: 720 } },
    },
  ],
  ...(containerPort
    ? {}
    : {
        webServer: {
          command: "pnpm run preview",
          env: { IR_PREVIEW_PORT: port },
          url: `http://127.0.0.1:${port}/health`,
          reuseExistingServer: false,
        },
      }),
});
