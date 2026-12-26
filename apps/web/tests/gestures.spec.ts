import { expect, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";

test.use({ reducedMotion: "reduce" });
const graft = '.map-node[data-inspect="allograft"]';

test("trackpad zoom anchors the topic and leaves its label at reading size", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?map=all"));
  const node = page.locator(graft);
  await node.hover();
  const label = page.locator(".map-label");
  await expect(label).toHaveText("Allograft");
  const width = await label.evaluate((el) => el.getBoundingClientRect().width);
  const zoom = page.getByTitle("Reset zoom");
  await page.mouse.wheel(0, -118);
  await expect(zoom).toHaveText("100%");
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -118);
  await page.keyboard.up("Control");
  await expect(zoom).toHaveText("325%");
  await expect(label).toBeInViewport({ ratio: 1 });
  expect(
    await label.evaluate((el) => el.getBoundingClientRect().width),
  ).toBeCloseTo(width, 0);
  expect(await node.evaluate((el) => el.matches(":hover"))).toBe(true);
});

test("keyboard panning and tabbing follow the magnified drawing", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  const zoom = page.getByTitle("Zoom in");
  for (let i = 0; i < 6; i++) await zoom.press("Enter");
  const drawing = page.locator(".diagram");
  const start = (await drawing.boundingBox())!;
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const moved = (await drawing.boundingBox())!;
  expect(moved.x).toBeLessThan(start.x);
  expect(moved.y).toBeLessThan(start.y);
  await page.locator(".atlas-preview").focus();
  for (const item of await drawing.getByRole("button").all()) {
    await page.keyboard.press("Tab");
    await expect(item).toBeFocused();
    await expect(item).toBeInViewport();
  }
  await expect(page.getByTitle("Reset zoom")).toHaveText("250%");
  await page.getByTitle("Fit view").press("Enter");
  await expect(page.getByTitle("Reset zoom")).toHaveText("100%");
  await expect(
    page.getByRole("button", { name: "Pan controls" }),
  ).toBeDisabled();
});

test("zooming out with the wheel leaves pan mode", async ({ page }) => {
  await withAccountRefresh(page, () => page.goto("/"));
  const zoom = page.getByTitle("Zoom in");
  await zoom.click();
  const pan = page.getByRole("button", { name: "Pan controls" });
  await pan.click();
  await page.locator(".viewport").hover();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, 100);
  await page.keyboard.up("Control");
  await expect(pan).toBeDisabled();
  await zoom.press("Enter");
  await zoom.press("Enter");
  await expect(zoom).toBeFocused();
  await expect(pan).toHaveAttribute("aria-pressed", "false");
});

test.describe("touch map", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("a single finger scrolls the page at normal zoom", async ({ page }) => {
    await withAccountRefresh(page, () => page.goto("/?map=all"));
    const session = await page.context().newCDPSession(page);
    const rect = (await page.locator(".viewport").boundingBox())!;
    const point = (dy: number) => [
      { x: rect.width / 2, y: rect.y + rect.height / 2 - dy, id: 1 },
    ];
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: point(0),
    });
    for (const dy of [20, 45, 70]) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: point(dy),
      });
    }
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    await expect(page.getByTitle("Reset zoom")).toHaveText("100%");
  });

  test("pinch, drag from a node and tap without zooming the page", async ({
    page,
  }) => {
    await withAccountRefresh(page, () => page.goto("/?map=all"));
    const session = await page.context().newCDPSession(page);
    const node = page.locator(graft);
    const center = () =>
      node.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          x: Math.round(r.left + r.width / 2),
          y: Math.round(r.top + r.height / 2),
        };
      });
    const { x, y } = await center();
    const pair = (radius: number) => [
      { x: x - radius, y, id: 1 },
      { x: x + radius, y, id: 2 },
    ];
    const end = () =>
      session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: pair(44),
    });
    for (const radius of [60, 76, 88]) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: pair(radius),
      });
    }
    await end();
    const zoom = page.getByTitle("Reset zoom");
    await expect(zoom).toHaveText("200%");
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
    expect(await center()).toEqual({ x, y });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1 }],
    });
    for (const offset of [16, 32, 48]) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + offset, y, id: 1 }],
      });
    }
    await end();
    await expect.poll(center).toEqual({ x: x + 48, y });
    await expect(page).toHaveURL("/?map=all");
    await node.tap();
    await expect(page.locator('[data-focus="allograft"]')).toBeVisible();
  });
});

test.describe("touch release", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("a zoomed map tap works even when no compatibility click reaches the drawing", async ({
    page,
  }) => {
    await withAccountRefresh(page, () => page.goto("/?map=all"));
    await page.getByRole("button", { name: "Zoom in", exact: true }).tap();
    await expect(page.getByTitle("Reset zoom")).toHaveText("125%");
    await page.locator(".atlas-map").evaluate((map) => {
      map.addEventListener("click", (e) => e.stopPropagation(), {
        capture: true,
      });
    });
    await page.locator(graft).tap();
    await expect(page.locator('[data-focus="allograft"]')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/?map=all");
  });
});
