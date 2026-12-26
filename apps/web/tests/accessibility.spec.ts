import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";

test.use({ reducedMotion: "reduce", trace: "off" });

async function audit(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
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
  await withAccountRefresh(page, () => page.goto("/"));
  await expect(
    page.getByRole("heading", { name: "Meet the players" }),
  ).toBeVisible();
  await audit(page, "atlas");
  await page.getByRole("button", { name: "Help and about" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await audit(page, "help and privacy");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Reply to Protein" }).click();
  const chat = page.getByRole("dialog", { name: "Cast chat" });
  await audit(page, "cast chat before reply");
  await chat.getByRole("button", { name: "Read the small print." }).click();
  await audit(page, "cast chat with reply");
  await chat.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: /view evidence/i }).click();
  const evidence = page.getByRole("dialog", { name: "Evidence" });
  await expect(evidence).toBeVisible();
  await audit(page, "evidence");
  await expect(evidence.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(evidence).toBeHidden();
  await expect(
    page.getByRole("button", { name: /view evidence/i }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in" });
  await expect(dialog.getByLabel("Email", { exact: true })).toBeVisible();
  await audit(page, "sign-in");
  await dialog.getByLabel("Password", { exact: true }).focus();
  await expect(dialog.locator(".book-blink")).toBeVisible();
  await dialog.getByLabel("Email", { exact: true }).focus();
  await expect(dialog.locator(".book-blink")).toBeHidden();
  await dialog.getByRole("button", { name: "Create account" }).click();
  const signup = page.getByRole("dialog", { name: "Create account" });
  await expect(signup.getByLabel("Name", { exact: true })).toBeVisible();
  await audit(page, "signup");
  await page.goto("/missing");
  await expect(
    page.getByRole("heading", { name: "View not found" }),
  ).toBeVisible();
  await audit(page, "missing page");
  await page.getByText("Ask Atlas what happened").click();
  await expect(page.getByText(/holding myself upside down/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open Immune Routes" }),
  ).toHaveAttribute("href", "/");
});

test("the journey directory and study overview meet automated WCAG checks", async ({
  page,
}) => {
  await page.goto("/?journey=organs");
  await expect(
    page.getByRole("region", { name: "Journey overview" }),
  ).toBeVisible();
  await audit(page, "study overview");
  await page.getByRole("button", { name: "Journeys", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Guided journeys" }),
  ).toBeVisible();
  await audit(page, "journey directory");
});

test("network, focused scenes and scene selection meet automated WCAG checks", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?map=all"));
  await audit(page, "full map");
  await page.locator(".directory .index-items button").first().click();
  await expect(page.locator(".wn-link").first()).toBeVisible();
  await audit(page, "neighbourhood");
  for (const name of ["Anatomy", "Mechanism"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator(".diagram [data-focus]").first()).toBeVisible();
    await audit(page, name);
    await page.locator(".place").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await audit(page, name + " scenes");
    await page.keyboard.press("Escape");
  }
});
