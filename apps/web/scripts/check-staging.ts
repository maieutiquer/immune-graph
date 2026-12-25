import assert from "node:assert/strict";

import { chromium, expect } from "@playwright/test";

const revision = process.argv[2];
assert.ok(revision && /^immune-routes-[a-z0-9-]+$/.test(revision));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    baseURL: "https://staging.immuneroutes.org",
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));
  const checkRevision = async () => {
    const health = await page.request.get("/health", { maxRedirects: 0 });
    assert.equal(health.status(), 200);
    assert.deepEqual(await health.json(), { status: "ok", revision });
  };
  await checkRevision();
  await page.goto("/?step=4");
  await expect(
    page.getByText("Recognise the pair", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /next step/i }).click();
  await expect(page).toHaveURL("/?step=5");
  await expect(
    page.getByText("Check your understanding", { exact: true }),
  ).toBeVisible();
  assert.deepEqual(errors, []);
  await checkRevision();
} finally {
  await browser.close();
}
