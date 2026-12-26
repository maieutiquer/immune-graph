import { expect, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";

// Keep raw messages, query strings, credentials and form data out of CI.
function source(url: string) {
  const path = URL.parse(url)?.pathname;
  if (path === "/" || path === "/api/account" || path === "/_.data")
    return path;
  return path?.startsWith("/assets/") ? "static asset" : "other resource";
}

test.use({ reducedMotion: "reduce", trace: "off" });

test("keyboard navigation, deep links and sign-in work after hydration", async ({
  page,
}) => {
  const failures: string[] = [];
  let phase = "initial load";
  page.on("pageerror", (error) => {
    const kind = [
      "TypeError",
      "SyntaxError",
      "RangeError",
      "ReferenceError",
    ].includes(error.name)
      ? error.name
      : "error";
    failures.push(phase + " uncaught " + kind);
  });
  page.on("console", (event) => {
    if (event.type() !== "error") return;
    const { url, line, column } = event.location();
    failures.push(
      `${phase} console error in ${source(url)} at ${line + 1}:${column + 1}`,
    );
  });
  page.on("response", (response) => {
    if (response.status() >= 500)
      failures.push(
        `${phase} HTTP ${response.status()} on ${source(response.url())}`,
      );
  });
  await withAccountRefresh(page, () => page.goto("/?step=2"));
  if (test.info().project.name === "chrome") {
    const sample = await page.evaluate(async () => {
      await document.fonts.ready;
      const bytes = { js: 0, css: 0, woff2: 0 };
      for (const entry of performance.getEntriesByType("resource")) {
        if (!(entry instanceof PerformanceResourceTiming)) continue;
        const url = new URL(entry.name);
        if (
          url.origin !== location.origin ||
          !url.pathname.startsWith("/assets/")
        )
          continue;
        for (const type of ["js", "css", "woff2"] as const)
          if (url.pathname.endsWith("." + type))
            bytes[type] += entry.encodedBodySize;
      }
      const navigation = performance.getEntriesByType("navigation")[0];
      const account = performance.getEntriesByName(
        location.origin + "/api/account",
      )[0];
      return {
        ...bytes,
        firstByteMs:
          navigation instanceof PerformanceNavigationTiming
            ? Math.round(navigation.responseStart)
            : null,
        accountEffectMs: account ? Math.round(account.startTime) : null,
      };
    });
    console.log("First atlas navigation", JSON.stringify(sample));
    // Fresh production Chrome at step 2. Compare encoded bodies only.
    // Time varies with runner load, so report timings without a CI gate.
    const baseline = { js: 138840, css: 8013, woff2: 72900 };
    for (const type of ["js", "css", "woff2"] as const) {
      if (!sample[type] || sample[type] > 1.15 * baseline[type])
        console.warn(
          "::warning::Review first navigation " +
            type +
            " bytes (" +
            sample[type] +
            " vs " +
            baseline[type] +
            ")",
        );
    }
  }
  phase = "journey";
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(
    page.getByRole("heading", { name: "Display a fragment" }),
  ).toBeVisible();
  phase = "search";
  const search = page.getByRole("button", {
    name: "Search atlas...",
    exact: true,
  });
  await expect(search).toHaveAttribute("aria-keyshortcuts", "Meta+k Control+k");
  await search.press("Enter");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();
  phase = "sign-in";
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in" });
  await expect(dialog.getByLabel("Email", { exact: true })).toBeVisible();
  // Finish the dialog's own refresh so it can't satisfy the reload check.
  await withAccountRefresh(page, () =>
    dialog.getByRole("button", { name: "Close" }).click(),
  );
  phase = "reload";
  await withAccountRefresh(page, () => page.reload());
  await expect(
    page.getByRole("heading", { name: "Display a fragment" }),
  ).toBeVisible();
  expect(failures).toEqual([]);
});

test("keyboard readers can skip the diagram, follow a step and resume a detour", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to current step" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Meet the players" }),
  ).toBeFocused();
  await expect(page).toHaveURL("/");
  const step = page.getByRole("heading", { name: "Capture the protein" });
  await page.getByRole("button", { name: "Next step" }).press("Enter");
  await expect(step).toBeFocused();
  await expect(step).toHaveAttribute("aria-live", "off");
  await expect(step).toBeInViewport();
  await page.getByRole("button", { name: "Search atlas..." }).press("Enter");
  const search = page.getByRole("searchbox");
  await search.fill("no-such-topic");
  await expect(page.getByRole("status")).toContainText("No results");
  await search.fill("T-cell receptor");
  await expect(page.getByRole("status")).toHaveText(/^[1-9]\d* results?$/);
  await expect(search).toBeFocused();
  await expect(search).toHaveAttribute("aria-controls", "atlas-results");
  await expect(
    page.getByRole("heading", { name: /^[1-9]\d* results?$/ }),
  ).toHaveId("atlas-results");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^T-cell receptor/ })
    .press("Enter");
  await expect(
    page.getByRole("heading", { name: "T-cell receptor", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Resume journey" }).press("Enter");
  await expect(step).toBeFocused();
  await expect(step).toBeInViewport();
  await expect(page).toHaveURL("/?step=2");
});
