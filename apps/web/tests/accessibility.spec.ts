import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

test.use({ reducedMotion: "reduce", trace: "off" });

async function audit(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  // Report only rule IDs and selectors. Never print account form contents.
  expect
    .soft(
      violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((n) => n.target),
      })),
      screen,
    )
    .toEqual([]);
}

test("atlas, dialogs and missing page meet automated WCAG checks", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Meet the players" }),
  ).toBeVisible();
  await audit(page, "atlas");
  await page.getByRole("button", { name: /view evidence/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await audit(page, "evidence");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Email", { exact: true })).toBeVisible();
  await audit(page, "sign-in");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(dialog.getByLabel("Name", { exact: true })).toBeVisible();
  await audit(page, "signup");
  await page.goto("/missing");
  await expect(
    page.getByRole("heading", { name: "View not found" }),
  ).toBeVisible();
  await audit(page, "missing page");
});
