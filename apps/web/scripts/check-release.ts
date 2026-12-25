import assert from "node:assert/strict";

import { chromium, expect } from "@playwright/test";

const [, , revision, target, source] = process.argv;
assert.ok(source && /^[a-f0-9]{40}$/.test(source));
assert.ok(target === "staging" || target === "production");
assert.ok(revision && /^immune-routes-[a-z0-9-]+$/.test(revision));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    baseURL:
      target === "production"
        ? "https://www.immuneroutes.org"
        : "https://staging.immuneroutes.org",
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));
  const checkRevision = async () => {
    const health = await page.request.get("/health", { maxRedirects: 0 });
    assert.equal(health.status(), 200);
    assert.deepEqual(await health.json(), {
      status: "ok",
      revision,
      source,
    });
  };
  await checkRevision();
  await page.goto("/?step=4");
  await expect(
    page.getByText("Recognise the pair", { exact: true }),
  ).toBeVisible();
  // Server-rendered controls can appear before hydration. Retry a fixed
  // destination so even a delayed first click cannot advance twice.
  const quiz = page.getByRole("button", { name: /^Step 5:/ });
  await expect(async () => {
    await quiz.click({ timeout: 2000 });
    await expect(page).toHaveURL("/?step=5", { timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await expect(
    page.getByText("Check your understanding", { exact: true }),
  ).toBeVisible();
  assert.deepEqual(errors, []);
  await checkRevision();
} finally {
  await browser.close();
}
