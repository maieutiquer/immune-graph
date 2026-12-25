import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce", trace: "off" });

test("keyboard navigation, deep links and sign-in work after hydration", async ({
  page,
}) => {
  const failures: string[] = [];
  page.on("pageerror", () => failures.push("uncaught exception"));
  page.on("console", (event) => {
    if (event.type() === "error") failures.push("console error");
  });
  page.on("response", (response) => {
    if (response.status() >= 500) failures.push("server error");
  });
  await page.goto("/?step=2");
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(
    page.getByRole("heading", { name: "Display a fragment" }),
  ).toBeVisible();
  const search = page.getByRole("button", { name: "Search atlas" });
  await search.press("Enter");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in" });
  await expect(dialog.getByLabel("Email", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Display a fragment" }),
  ).toBeVisible();
  expect(failures).toEqual([]);
});
