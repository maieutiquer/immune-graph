import { defineConfig } from "@playwright/test";

const containerPort = process.env.CONTAINER_PORT;
const baseURL = "http://127.0.0.1:" + (containerPort || "4173");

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
  webServer: containerPort
    ? undefined
    : {
        command: "pnpm run preview",
        url: baseURL + "/health",
        reuseExistingServer: false,
      },
});
