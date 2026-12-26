import { expect, test } from "@playwright/test";
import { claims, entries, studies } from "@repo/knowledge-base";

test.use({ reducedMotion: "reduce" });

test("guests can search locally, follow a claim and return to their results", async ({
  page,
}) => {
  await page.goto("/science");
  await page
    .getByRole("main")
    .getByRole("link", { name: "scientific evidence index" })
    .click();
  const input = page.getByRole("searchbox", { name: "Search evidence" });
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await input.fill("Lanzavecchia");
  const source = page.getByRole("article").first();
  await expect(source).toContainText(claims["C-003"]!.locator);
  await expect(source).toContainText(claims["C-003"]!.limit);
  await expect(
    source.getByRole("link", { name: /Lanzavecchia/ }),
  ).toHaveAttribute("href", claims["C-003"]!.url);
  await expect(
    source.getByRole("link", { name: /Lanzavecchia/ }),
  ).toHaveAccessibleName(
    claims["C-003"]!.source +
      " " +
      claims["C-003"]!.locator +
      " (opens in a new tab)",
  );
  await expect(page).toHaveURL("/evidence");
  expect(requests.some((url) => url.includes("Lanzavecchia"))).toBe(false);
  await source.getByRole("link", { name: /View claim C-003/ }).press("Enter");
  await expect(page).toHaveURL("/evidence?claim=C-003");
  await expect(page.getByRole("heading", { name: "C-003" })).toBeFocused();
  await expect(
    page.getByRole("link", { name: "C-003", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Capture the protein" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "B-cell receptor", exact: true }),
  ).toBeVisible();
  const crossReference = page
    .getByRole("link", { name: "C-002", exact: true })
    .last();
  await crossReference.press("Enter");
  await expect(page.getByRole("heading", { name: "C-002" })).toBeFocused();
  await page.goBack();
  await expect(crossReference).toBeFocused();
  await expect(crossReference).toBeInViewport();
  await page.goBack();
  await expect(input).toHaveValue("Lanzavecchia");
  await expect(
    source.getByRole("link", { name: /View claim C-003/ }),
  ).toBeFocused();
  await input.fill("unknown-claim-xyz");
  await expect(page.getByRole("status")).toHaveText("0 results");
  await page.getByRole("button", { name: "Reset search" }).click();
  await expect(input).toBeFocused();
  await page.getByRole("button", { name: /^Topics / }).click();
  await expect(page.getByRole("status")).toHaveText(
    Object.keys(entries).length + " results",
  );
  const rows = page.getByRole("article");
  const before = await rows.count();
  await page.getByRole("button", { name: "Show more results" }).press("Enter");
  await expect(rows.nth(before)).toBeFocused();
});

test("narrow screens can browse mechanisms and reveal quiz explanations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/evidence");
  const categories = page.getByRole("combobox", { name: "Show" });
  await categories.selectOption("Mechanisms");
  const first = page.getByRole("article").first();
  await expect(first).toContainText("B-cell capture");
  await expect(
    first.getByRole("link", { name: "B-cell receptor", exact: true }),
  ).toHaveAttribute("href", "/?view=mechanism&map=focus&topic=bcr");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await categories.selectOption("Quizzes");
  await expect(page.getByRole("status")).toHaveText(
    studies.length + 1 + " results",
  );
  await expect(first.getByText(/^Correct ·/)).toBeHidden();
  await first.locator("summary").press("Enter");
  await expect(first.getByText(/^Correct ·/)).toBeVisible();
  await expect(first.getByText(/^Hint ·/)).toHaveCount(2);
  await expect(first).toContainText(
    "The protein links the two cells’ responses",
  );
  await first.getByRole("link", { name: "Take quiz" }).click();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(page.getByRole("radio")).toHaveCount(3);
});

test("claim permalinks work without opening the atlas first", async ({
  page,
}) => {
  await page.goto("/evidence?claim=C-716");
  await expect(page.getByRole("heading", { name: "C-716" })).toBeVisible();
  await page.getByRole("link", { name: "Open in atlas" }).first().click();
  await expect(page.locator(".ir-sites")).toBeVisible();
  await page.goto("/evidence?claim=missing");
  await expect(
    page.getByRole("heading", { name: "Claim not found" }),
  ).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Evidence index" })
    .click();
  await expect(page.getByRole("searchbox")).toBeVisible();
});
