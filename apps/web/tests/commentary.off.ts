import { expect, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";
import { createAccount } from "./create-account";

test.skip(
  process.env.TEST_DATABASE !== "1",
  "Requires an isolated test database",
);
test.use({ trace: "off", screenshot: "off", video: "off" });
test.describe.configure({ retries: 0 });

test("the release switch hides commentary without touching preferences or lessons", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("immune-routes:guest-commentary") === null)
      localStorage.setItem("immune-routes:guest-commentary", "true");
  });
  const extras = page.locator(
    ".book-icon, .book-note, .cast-toggle, .cast-preview",
  );
  await withAccountRefresh(page, () => page.goto("/?step=3"));
  await expect(
    page.getByText(/The B cell breaks the captured protein/),
  ).toBeVisible();
  await expect(extras).toHaveCount(0);
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(extras).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await expect(page.locator(".account-intro")).not.toContainText(
    /cast commentary/i,
  );
  await expect(extras).toHaveCount(0);
  await withAccountRefresh(page, () => page.goto("/?journey=barriers&step=6"));
  await expect(page.getByRole("radio")).toHaveCount(3);
  await expect(extras).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("immune-routes:guest-commentary"),
    ),
  ).toBe("true");
  const response = await page.goto("/missing");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "View not found" }),
  ).toBeVisible();
  await expect(page.getByText("Ask Atlas what happened")).toHaveCount(0);
  await expect(extras).toHaveCount(0);
});

test("a stale tab cannot overwrite the saved choice, but bookmarks still work", async ({
  page,
}) => {
  await page.goto("/?step=2");
  await createAccount(page, "Robin");
  await expect(
    page.getByRole("switch", { name: "Cast commentary" }),
  ).toHaveCount(0);
  await expect(page.locator(".book-icon, .cast-toggle")).toHaveCount(0);
  const { sessionTag } = await (await page.request.get("/api/account")).json();
  const response = await page.request.post("/api/account", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Account-Session": sessionTag,
    },
    data: { commentary: false },
  });
  expect(response.status()).toBe(403);
  await page.getByRole("button", { name: "Save my place" }).click();
  await expect(page.getByText("Place saved.", { exact: true })).toBeVisible();
  expect(await (await page.request.get("/api/account")).json()).toMatchObject({
    user: { commentary: true },
    place: "step=2",
  });
});
