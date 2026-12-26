import { expect, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";

test.use({ reducedMotion: "reduce", trace: "off" });

test("header controls stay reachable at the atlas breakpoints", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  const header = page.getByRole("banner");
  const menu = header.getByRole("button", { name: "Menu", exact: true });
  for (const width of [320, 375, 900, 901, 1100, 1101, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(menu).toBeVisible({ visible: width <= 900 });
    await expect(header.getByRole("navigation")).toBeVisible({
      visible: width > 900,
    });
    const fits = await header.evaluate(async (el) => {
      await document.fonts.ready;
      return (
        el.scrollWidth <= el.clientWidth &&
        [...el.querySelectorAll("button")].every((button) => {
          const box = button.getBoundingClientRect();
          return (
            !box.width ||
            (box.width >= 32 && box.left >= 0 && box.right <= innerWidth)
          );
        })
      );
    });
    expect(fits, "Header at " + width + "px").toBe(true);
  }
});

test("primary actions and keyboard focus share the atlas theme", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  const next = page.getByRole("button", { name: "Next step" });
  const accent = await next.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  expect(accent).not.toBe("rgba(0, 0, 0, 0)");
  await expect(next).toHaveCSS("height", "48px");
  const tab = page.getByRole("button", { name: "Anatomy", exact: true });
  const idle = await tab.evaluate((el) => getComputedStyle(el).color);
  await tab.hover();
  await expect(tab).not.toHaveCSS("color", idle);
  await page.getByRole("button", { name: "Search atlas..." }).press("Enter");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await expect(search).toHaveCSS("outline-color", accent);
  await expect(search).toHaveCSS("outline-style", "solid");
  await expect(search).toHaveCSS("font-size", "16px");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const copy = page.getByRole("button", { name: "Copy link" });
  await expect(copy).toHaveCSS("background-color", accent);
  await expect(copy).toHaveCSS("height", "48px");
});

test("the atlas keeps its dark theme and honours scoped shadcn tokens", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await withAccountRefresh(page, () => page.goto("/"));
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  const next = page.getByRole("button", { name: "Next step" });
  await next.evaluate((el) => {
    el.style.setProperty("--primary", "rgb(100, 220, 203)");
    el.style.setProperty("--radius", "14px");
  });
  await expect(next).toHaveCSS("background-color", "rgb(100, 220, 203)");
  await expect(next).toHaveCSS("border-radius", "14px");
  await next.hover();
  const hover = await next.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  expect(hover).not.toBe("rgb(100, 220, 203)");
  await next.evaluate((el) =>
    el.style.setProperty("--primary", "rgb(11, 40, 100)"),
  );
  await expect(next).not.toHaveCSS("background-color", hover);

  await page.getByRole("button", { name: "All steps" }).click();
  const first = page
    .getByRole("dialog")
    .locator('[data-variant="row"]')
    .first();
  const trailing = first.locator('[data-icon="inline-end"]');
  await expect(trailing).toHaveCSS("width", "17px");
  expect(
    await trailing.evaluate((el) =>
      parseFloat(getComputedStyle(el).marginLeft),
    ),
  ).toBeGreaterThan(0);
});
