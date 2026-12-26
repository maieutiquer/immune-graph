import { expect, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";

test.use({ reducedMotion: "no-preference" });

test("the network loops without navigating, stops for inspection and respects controls", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  const player = page.locator(".playback-panel");
  const frame = player.getByRole("button", { name: /^Frame/ });
  const pause = player.getByRole("button", { name: "Pause animation" });
  const speed = player.getByRole("button", { name: /Animation speed/ });
  await speed.click();
  await speed.click();
  await expect(speed).toHaveText("2×");
  await player.getByRole("button", { name: "Replay animation" }).click();
  await expect(frame.first()).toHaveAttribute("aria-pressed", "true");
  await expect(frame.nth(1)).toHaveAttribute("aria-pressed", "true", {
    timeout: 7000,
  });
  await pause.click();
  await expect(page.locator(".tracker").first()).toHaveCSS(
    "animation-play-state",
    "paused",
  );
  await expect(player.locator("i")).toHaveCSS("animation-play-state", "paused");
  await frame.last().press("Enter");
  await expect(player).toContainText("signal back");
  await expect(page).toHaveURL("/");
  await player
    .getByRole("button", { name: "Play animation", exact: true })
    .click();
  await expect(frame.first()).toHaveAttribute("aria-pressed", "true", {
    timeout: 7000,
  });
  await page.getByRole("button", { name: "View evidence" }).click();
  await expect(player.locator("i")).toHaveCSS("animation-play-state", "paused");
  await page.keyboard.press("Escape");
  await expect(player.locator("i")).toHaveCSS(
    "animation-play-state",
    "running",
  );
  await page
    .locator(".network")
    .getByRole("button", { name: "B cell", exact: true })
    .press("Enter");
  await expect(page).toHaveURL("/?topic=bcell");
  await expect(frame.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(
    player.getByRole("button", { name: "Play animation", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume journey" }).click();
  await pause.click();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(speed).toHaveText("2×");
  await expect(
    player.getByRole("button", { name: "Play animation", exact: true }),
  ).toBeVisible();
});

test("a narrow still view offers manual captions, a tour and quiz replay", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await withAccountRefresh(page, () => page.goto("/?journey=barriers&step=2"));
  const example = page.locator(".study .playback-panel");
  await expect(
    example.getByRole("button", { name: "Play animation", exact: true }),
  ).toBeVisible();
  await example.getByRole("button", { name: /Frame 3/ }).click();
  await expect(example).toContainText("towards the throat");
  await expect(example.locator(".mucus")).toHaveCSS("animation-name", "none");
  await expect(page).toHaveURL("/?journey=barriers&step=2");
  await page.getByRole("button", { name: "Topic tour" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "Play animation", exact: true }),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^Frame/ })).toHaveCount(5);
  await expect(dialog.getByText(/Topics in reading order/)).toBeVisible();
  expect(
    await dialog
      .locator(".chapters button")
      .evaluateAll((buttons) =>
        buttons.every((button) => button.getBoundingClientRect().width >= 24),
      ),
  ).toBe(true);
  expect(
    await dialog.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth &&
        document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Step 6:/ }).click();
  await expect(page.locator(".playback-panel")).toHaveCount(0);
  const review = page.getByRole("button", { name: "Replay explanation" });
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("status")).toContainText("Try again");
  await expect(review).toHaveCount(0);
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await review.click();
  await expect(dialog.locator(".example")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(review).toBeFocused();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  await expect(page).toHaveURL("/?journey=barriers&step=6");
});

test("the linked quiz stays still until the reader asks for a replay", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?step=5"));
  await expect(page.locator(".playback-panel")).toHaveCount(0);
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Replay explanation" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Frame 3/ }).click();
  await expect(dialog.locator('[data-artwork="tcr"]')).toBeVisible();
  await expect(page).toHaveURL("/?step=5");
});

test("speed changes preserve the playhead near the end of a paused frame", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?step=3"));
  await page.getByRole("button", { name: "Pause animation" }).click();
  const bar = page.locator(".chapters i");
  await bar.evaluate((el) => {
    el.getAnimations()[0]!.currentTime = 5600;
  });
  await page.getByRole("button", { name: /Animation speed/ }).click();
  await expect
    .poll(() => bar.evaluate((el) => el.getAnimations()[0]?.playbackRate))
    .toBe(1.5);
  expect(
    await bar.evaluate((el) => el.getAnimations()[0]!.currentTime),
  ).toBeCloseTo(5600, 0);
  await page
    .getByRole("button", { name: "Play animation", exact: true })
    .click();
  await expect(page.getByRole("button", { name: /Frame 2/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
