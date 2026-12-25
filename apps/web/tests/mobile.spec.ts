import { expect, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";

test.use({
  reducedMotion: "reduce",
  trace: "off",
  viewport: { width: 320, height: 640 },
});

test("sign-in and signup fit a narrow screen without horizontal scrolling", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  for (const name of ["Sign in", "Create account"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const dialog = page.getByRole("dialog", { name });
    await expect(dialog.getByLabel("Email", { exact: true })).toBeVisible();
    await expect(
      dialog.getByRole("button", { name, exact: true }),
    ).toBeEnabled();
    expect(
      await dialog.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
