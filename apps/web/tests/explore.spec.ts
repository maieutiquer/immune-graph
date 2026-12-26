import { expect, test } from "@playwright/test";
import { entries } from "@repo/knowledge-base";
import { mechanisms } from "@repo/knowledge-base/mechanisms";
import { edges } from "@repo/knowledge-base/network";
import { sites } from "@repo/knowledge-base/sites";

test("the full map and searchable directory lead to individual sources", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".atlas-preview").click();
  const directory = page.getByRole("complementary", {
    name: "Network directory",
  });
  const rows = directory.locator(".index-items button");
  await expect(page.locator(".map-node")).toHaveCount(
    Object.keys(entries).length,
  );
  await expect(rows).toHaveCount(
    Object.values(entries).filter((entry) => entry.kind === "Cell").length,
  );
  await directory.getByRole("button", { name: /^Topics/ }).click();
  await expect(rows).toHaveCount(Object.keys(entries).length);
  await directory.getByRole("button", { name: /^Links/ }).click();
  await expect(rows).toHaveCount(edges.length);
  await directory.getByRole("searchbox").fill("c3b");
  await rows.filter({ hasText: "Phagocytosis" }).click();
  const evidence = page.getByRole("dialog", { name: "Connection evidence" });
  await expect(evidence.getByRole("link").first()).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  await evidence.getByRole("button", { name: /^C3b/ }).click();
  await expect(page.locator('[data-focus="c3b"]')).toBeVisible();
  await page.locator("[data-edge]").first().press("Enter");
  await expect(evidence).toBeVisible();
});

test("pickers focus the searched topic and restore the location on reload", async ({
  page,
}) => {
  await page.goto("/?map=all");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Anatomy", exact: true }).click();
  await expect(dialog.locator(".scene-choice")).toHaveCount(sites.length);
  await dialog.getByRole("searchbox").fill("c3b");
  await dialog.getByRole("button", { name: /Show C3b/ }).click();
  await expect(page).toHaveURL(/site=/);
  await page.reload();
  const mark = page.locator('[data-focus="c3b"]');
  await expect(mark).toBeVisible();
  await page.getByRole("button", { name: "Diagram sources" }).click();
  await expect(dialog.getByRole("link").first()).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Mechanism", exact: true }).click();
  await expect(page.locator('.mech [data-focus="c3b"]')).toBeVisible();
  await page.locator(".place").click();
  await expect(dialog.locator(".scene-choice")).toHaveCount(mechanisms.length);
  await dialog.getByRole("searchbox").fill("neutrophil");
  await dialog
    .getByRole("button", { name: /Show Neutrophil$/ })
    .first()
    .click();
  await expect(page.locator('.mech [data-focus="neutrophil"]')).toBeVisible();
});

test("journey focus follows the view and playback controls", async ({
  page,
}) => {
  await page.goto("/?journey=complement&step=4");
  const canvas = page.locator(".canvas");
  await canvas.getByRole("button", { name: "Pause animation" }).click();
  for (const name of ["Network", "Anatomy", "Mechanism"]) {
    await canvas.getByRole("button", { name, exact: true }).click();
    await expect(
      canvas.locator('.diagram[data-closeup=true] [data-focus="c3b"]'),
    ).toBeVisible();
    await expect(canvas).toHaveAttribute("data-paused", "true");
  }
  await canvas.getByRole("button", { name: "Replay animation" }).click();
  await expect(canvas).toHaveAttribute("data-paused", "false");
});

test("switching away from linked recognition keeps a visible antigen", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("aside")
    .getByRole("button", { name: /Protein antigen/ })
    .click();
  await page.getByRole("button", { name: "Mechanism", exact: true }).click();
  await expect(page.locator('[data-focus="antigen"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-focus="antigen"]')).toBeVisible();
});

test("a study quiz opens without a highlighted answer", async ({ page }) => {
  await page.goto("/?journey=memory&step=5&view=mechanism");
  await expect(page.getByRole("radio")).toHaveCount(3);
  await expect(page.locator(".atlas-map")).toBeVisible();
  await expect(page.locator("[data-focus]")).toHaveCount(0);
});

test("keyboard focus follows a newly selected actor", async ({ page }) => {
  await page.goto("/?journey=memory&view=mechanism");
  await page
    .locator(".mech")
    .getByRole("button", { name: /Memory CD8/ })
    .press("Enter");
  await expect(
    page.locator('[data-focus="memory-t"] [role=button]'),
  ).toBeFocused();
});
