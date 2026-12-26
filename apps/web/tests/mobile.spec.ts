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
    const submit = dialog.getByRole("button", { name, exact: true });
    await expect(submit).toBeEnabled();
    expect((await submit.boundingBox())!.width).toBeCloseTo(
      (await dialog.getByLabel("Email", { exact: true }).boundingBox())!.width,
      0,
    );
    expect(
      await dialog.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("a narrow mechanism detour restores commentary and keeps evidence within reach", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?step=2&scene=3"));
  const toggle = page.getByRole("button", { name: "Cast commentary" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("figure")).toContainText("excerpts");
  await page.getByRole("button", { name: "Return to step 2" }).click();
  await expect(
    page.getByRole("figure", { name: "Fictional dialogue" }),
  ).toContainText("B cell");
  await expect(page).toHaveURL("/?step=2");
  await expect(toggle).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "View evidence" }).click();
  await expect(page.getByRole("dialog", { name: "Evidence" })).toBeVisible();
});

test("a narrow journey supports a detour from the illustrated lesson", async ({
  page,
}) => {
  await page.goto("/?step=3&topic=mhc-i");
  await expect(
    page.getByRole("heading", { name: "MHC I", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Resume journey" }).click();
  await expect(page).toHaveURL("/?step=3");
});

test("the longest filename in cast chat wraps on a phone", async ({ page }) => {
  await withAccountRefresh(page, () => page.goto("/?step=3"));
  await page.getByRole("button", { name: "Next script" }).click();
  await page.getByRole("button", { name: "Reply to Peptide" }).click();
  const chat = page.getByRole("dialog", { name: "Cast chat" });
  await chat.getByRole("button", { name: "Check version history." }).click();
  await expect(chat.getByText(/actually_final_small.pdf/)).toBeVisible();
  expect(
    await chat.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth &&
        document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("long cell names, icons and study commentary fit without motion", async ({
  page,
}) => {
  await withAccountRefresh(page, () =>
    page.goto("/?journey=dendritic-specialists"),
  );
  const grid = page.getByRole("region", { name: "Journey overview" });
  await grid
    .getByRole("button", { name: /Type 2 conventional dendritic cell/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Type 2 conventional dendritic cell" }),
  ).toBeVisible();
  await expect(grid.locator("[aria-current] .kind-icon")).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(page.getByRole("figure")).toContainText("seating plan");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test.describe("touch controls", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("expanded controls leave room for taps, panning and sources", async ({
    page,
  }) => {
    await withAccountRefresh(page, () => page.goto("/"));
    await page.getByTitle("Expand canvas").tap();
    const canvas = page.locator(".canvas");
    for (const width of [320, 375, 390, 430, 501, 768]) {
      await page.setViewportSize({ width, height: 844 });
      await canvas.getByTitle("Zoom in").tap();
      const drawing = canvas.locator(".diagram");
      const before = (await drawing.boundingBox())!;
      const pan = canvas.getByRole("button", { name: "Pan controls" });
      await pan.tap();
      await canvas.getByTitle("Pan right").tap();
      expect((await drawing.boundingBox())!.x).toBeLessThan(before.x);
      await pan.tap();
      await canvas.getByTitle("Fit view").tap();
      await expect(canvas.getByTitle("Reset zoom")).toHaveText("100%");
      await canvas.getByRole("button", { name: "Diagram sources" }).tap();
      await page.getByRole("button", { name: "Close", exact: true }).tap();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await canvas.getByTitle("Show journey").tap();
    await expect(page.getByRole("complementary")).toBeVisible();
  });

  test("quiz, map, topic and study controls do not overlap", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const route of [
      "/?step=5",
      "/?map=all",
      "/?topic=allograft",
      "/?journey=organs",
    ]) {
      await withAccountRefresh(page, () => page.goto(route));
      const canvas = page.locator(".canvas");
      for (const width of [320, 390, 501, 844]) {
        await page.setViewportSize({
          width,
          height: width === 844 ? 390 : 720,
        });
        const issues = await canvas.evaluate(async (el) => {
          await document.fonts.ready;
          const buttons = Array.from(el.querySelectorAll("button")).filter(
            (b) => b.offsetWidth && !b.closest(".study-grid"),
          );
          return buttons
            .filter((b) => {
              const r = b.getBoundingClientRect();
              return (
                r.width < 24 ||
                r.height < 24 ||
                r.left < 0 ||
                r.right > innerWidth ||
                buttons.some((other) => {
                  if (other === b) return false;
                  const o = other.getBoundingClientRect();
                  return (
                    o.left < r.right &&
                    o.right > r.left &&
                    o.top < r.bottom &&
                    o.bottom > r.top
                  );
                })
              );
            })
            .map((b) => b.getAttribute("aria-label") || b.innerText);
        });
        expect(issues, route + " at " + width).toEqual([]);
      }
      await canvas.getByTitle("Expand canvas").tap();
      await canvas.getByTitle("Zoom in").tap();
      await expect(canvas.getByTitle("Show journey")).toBeInViewport({
        ratio: 1,
      });
      await expect(canvas.getByTitle("Fit view")).toBeInViewport({ ratio: 1 });
    }
  });
});

test("diagram sources are reachable on a phone and the expanded lesson fits in landscape", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?topic=allograft"));
  await page.getByRole("button", { name: "Diagram sources" }).click();
  await expect(
    page.getByRole("dialog", { name: "Diagram sources" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await withAccountRefresh(page, () => page.goto("/"));
  await page.getByRole("button", { name: "Expand canvas" }).click();
  const drawing = page.locator(".diagram");
  await expect(drawing).toBeInViewport({ ratio: 1 });
  expect((await drawing.boundingBox())!.height).toBeGreaterThan(170);
  await expect(page.locator(".playback-panel")).toBeInViewport({ ratio: 1 });
});

test("keyboard links from a topic bring the requested diagram into view", async ({
  page,
}) => {
  for (const [topic, action] of [
    ["bcr", "See mechanism"],
    ["location", "See anatomy"],
  ] as const) {
    await withAccountRefresh(page, () => page.goto("/?topic=" + topic));
    const show = page.getByRole("button", { name: action });
    await show.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await show.press("Enter");
    await expect(
      page.getByRole("region", { name: "Interactive atlas" }),
    ).toBeFocused();
    await expect(page.locator(".diagram")).toBeInViewport();
  }
});

test("the complete guiding question precedes the phone diagram", async ({
  page,
}) => {
  await withAccountRefresh(page, () =>
    page.goto("/?journey=complement&step=4"),
  );
  const intro = page.locator(".mobile-intro");
  await expect(intro).toContainText(
    "tag bacteria, call for help and damage membranes?",
  );
  await expect(intro).toBeInViewport({ ratio: 1 });
  expect(await intro.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.locator('.wn-stage [data-inspect="phagocytosis"]').press("Enter");
  await expect(intro).toContainText("Exploring from Complement");
  await expect(intro).toContainText("Phagocytosis");
});
