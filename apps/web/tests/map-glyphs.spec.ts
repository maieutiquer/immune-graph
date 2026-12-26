import { expect, test } from "@playwright/test";
import { entries } from "@repo/knowledge-base";

import { withAccountRefresh } from "./account-refresh";

test("non-cell map nodes show shared artwork without a second tooltip", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?map=all"));
  const nodes = page.locator(".map-node");
  await expect(nodes.locator("title")).toHaveCount(0);
  const drawn = await nodes.evaluateAll((items) =>
    items.flatMap((item) => {
      const bounds = item.querySelector("use")?.getBBox();
      return bounds?.width && bounds.height
        ? [item.getAttribute("data-inspect")]
        : [];
    }),
  );
  const nonCells = Object.keys(entries).filter(
    (id) => entries[id]!.kind !== "Cell",
  );
  expect(drawn).toEqual(expect.arrayContaining(nonCells));

  await page.locator('.map-node[data-inspect="allograft"]').click();
  await expect(page.locator('[data-focus="allograft"]')).toBeVisible();
});
