import { expect, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";

test("selecting a lymphatic marker updates the topic without replaying or resetting the diagram", async ({
  page,
}) => {
  const original = "/?journey=organs&view=anatomy&topic=node&site=lymph";
  await withAccountRefresh(page, () => page.goto(original));
  const map = page.locator(".ir-sites");
  const originalSvg = await map.elementHandle();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  const zoom = page.getByTitle("Reset zoom");
  await expect(zoom).toHaveText("125%");
  for (const [label, id, title] of [
    ["Dendritic cell", "dendritic", "Dendritic cell"],
    ["Draining node", "node", "Lymph node"],
  ] as const) {
    await map
      .getByRole("button", { name: new RegExp("^" + label) })
      .locator("rect")
      .click();
    await expect(page).toHaveURL(original.replace("topic=node", "topic=" + id));
    await expect(page.locator(".step-heading h2")).toHaveText(title);
    await expect(map.locator("[data-focus]")).toHaveAttribute("data-focus", id);
    await expect(zoom).toHaveText("125%");
    expect(await originalSvg.evaluate((el) => el.isConnected)).toBe(true);
  }
  await page
    .locator(".study-grid")
    .getByRole("button", { name: /Lymph node/ })
    .click();
  await expect(page).toHaveURL(
    "/?journey=organs&step=2&view=anatomy&site=lymph",
  );
  await expect(zoom).toHaveText("125%");
  await page.goBack();
  await expect(page).toHaveURL(original);
});

test("a region with several topics offers a choice instead of opening the first topic", async ({
  page,
}) => {
  const original = "/?view=anatomy&topic=cdc2&site=blood";
  await withAccountRefresh(page, () => page.goto(original));
  const region = page
    .locator(".ir-sites")
    .getByRole("button", { name: /^Dendritic cell/ });
  await region.press("Enter");
  const chooser = page.getByRole("dialog", { name: "Dendritic cell" });
  await expect(chooser.locator(".topics button")).toHaveCount(3);
  await expect(page).toHaveURL(original);
  await chooser
    .getByRole("button", { name: /Type 1 conventional dendritic cell/ })
    .click();
  await expect(page).toHaveURL(original.replace("cdc2", "cdc1"));
  await expect(region).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".step-heading h2")).toHaveText(
    "Type 1 conventional dendritic cell",
  );
});

test("the lymph node and follicle do not open the border topic", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?view=anatomy"));
  const label = (name: string) =>
    page.locator(".ir-callout").filter({ hasText: name });
  await label("B-cell follicle").locator("text").click();
  await expect(page).toHaveURL("/?view=anatomy&topic=bcell");
  await expect(label("B-cell follicle")).toHaveAttribute(
    "aria-current",
    "true",
  );
  await label("T–B border").locator("text").click();
  await expect(page).toHaveURL("/?view=anatomy&topic=location");
  await label("Lymph node").locator("text").click();
  await expect(page).toHaveURL("/?view=anatomy&topic=node");
  await expect(page.locator(".step-heading h2")).toHaveText("Lymph node");
});

test("keyboard focus follows the lymph node into its anatomy diagram", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?view=anatomy"));
  await page
    .getByRole("group", { name: "Lymph node cross-section" })
    .getByRole("button", { name: "Lymph node", exact: true })
    .press("Enter");
  await expect(page).toHaveURL("/?view=anatomy&topic=node");
  const marker = page
    .locator(".ir-sites")
    .getByRole("button", { name: "Lymph node", exact: true });
  await expect(marker).toHaveAttribute("aria-current", "true");
  await expect(marker).toBeFocused();
});
