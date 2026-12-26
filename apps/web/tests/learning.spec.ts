import { expect, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";

test.use({ reducedMotion: "reduce" });

test("retracing a topic and resuming a journey are independent", async ({
  page,
}) => {
  const original = "/?journey=complement&step=4";
  await withAccountRefresh(page, () => page.goto(original));
  const map = page.locator(".wn-stage");
  const rail = page.getByRole("region", { name: "Journey overview" });
  const highlighted = map.locator('[data-emphasis="Lesson"]');
  await expect(highlighted.first()).toBeVisible();
  await page.getByRole("button", { name: "Lesson links" }).click();
  await expect(highlighted).toHaveCount(0);
  await map.locator('[data-inspect="phagocytosis"]').press("Enter");
  await expect(map.locator('[data-inspect="c3b"]')).toHaveAttribute(
    "data-emphasis",
    "Previous",
  );
  await expect(rail.locator('[aria-current="step"]')).toContainText("C3b");
  await map.locator('[data-inspect="macrophage"]').press("Enter");
  await expect(map.locator('[data-inspect="phagocytosis"]')).toBeVisible();
  await page
    .getByRole("button", { name: "Back to Phagocytosis" })
    .press("Enter");
  await expect(page).toHaveURL(original + "&topic=phagocytosis");
  await expect(page.getByRole("button", { name: /Back to C3b/ })).toBeVisible();
  await page.getByRole("button", { name: "Resume journey" }).click();
  await expect(page).toHaveURL(original);
  await page.goto(original + "&topic=phagocytosis");
  await expect(page.getByRole("button", { name: /Back to C3b/ })).toHaveCount(
    0,
  );
});

test("a guest can opt in, continue and clear progress without saving quiz answers", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Journeys").click();
  await button("Remember progress on this device").click();
  await expect(button("Stop and clear progress")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Complement / })
    .click();
  await page.getByRole("button", { name: /^Step 4:/ }).click();
  await page.getByTitle("Expand canvas").click();
  await page.locator('.wn-stage [data-inspect="phagocytosis"]').press("Enter");
  await expect(page.getByTitle("Show journey")).toBeVisible();
  await button("Library").click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: /^Phagocytosis / }),
  ).not.toContainText("Visited");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await page.getByTitle("Show journey").click();
  await button("Library").click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: /^Phagocytosis / }),
  ).toContainText("Visited");
  await button("Unvisited").click();
  await expect(
    dialog.getByRole("button", { name: /^Phagocytosis / }),
  ).toHaveCount(0);
  await button("New & updated").click();
  await expect(dialog).toContainText("No topics match");
  await page.goto("/?journey=organs&step=3");
  await expect(page.locator("#reading")).toHaveText("Lymphocyte recirculation");
  await page.goto("/guide");
  await page.getByRole("link", { name: /Continue Complement/ }).click();
  await expect(page).toHaveURL("/?journey=complement&step=4");
  await page.getByRole("button", { name: /^Step 7:/ }).click();
  await page.getByRole("radio", { name: "C3b" }).check();
  await button("Check answer").click();
  await button("Finish journey").click();
  await expect(button("Journey finished")).toBeVisible();
  await page.locator('.map-node[data-inspect="bcell"]').click();
  await button("Resume journey").click();
  await expect(page.getByRole("status")).toContainText("Correct!");
  await page.reload();
  await expect(page.getByRole("radio", { name: "C3b" })).not.toBeChecked();
  await button("Journeys").click();
  await expect(
    dialog.getByRole("button", { name: /^Complement / }),
  ).toContainText("Finished");
  await button("Stop and clear progress").click();
  await button("Erase progress").click();
  await expect(button("Remember progress on this device")).toBeVisible();
  await expect(dialog).not.toContainText("Finished");
});
