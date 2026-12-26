import { defineConfig } from "@playwright/test";

if (process.env.CI && process.env.TEST_DATABASE !== "1")
  throw new Error(
    "CI browser checks require the disposable account and passkey database",
  );

const containerPort = process.env.CONTAINER_PORT;
// Chrome accepts localhost as a WebAuthn relying party but rejects IP addresses.
const port =
  containerPort ||
  (process.env.BETTER_AUTH_URL && new URL(process.env.BETTER_AUTH_URL).port) ||
  "4173";
const baseURL = "http://localhost:" + port;

const commentaryOff = process.env.COMMENTARY_ENABLED === "false";

export default defineConfig({
  testDir: "./tests",
  testMatch: commentaryOff ? "**/commentary.off.ts" : "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  failOnFlakyTests: !!process.env.CI,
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
    ...(process.env.CI && !commentaryOff
      ? [
          {
            name: "firefox",
            testMatch: "**/navigation.spec.ts",
            use: { browserName: "firefox" as const },
          },
          {
            name: "mobile-webkit",
            testMatch: ["**/navigation.spec.ts", "**/mobile.spec.ts"],
            use: {
              browserName: "webkit" as const,
              viewport: { width: 390, height: 844 },
              isMobile: true,
              hasTouch: true,
            },
          },
        ]
      : []),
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
