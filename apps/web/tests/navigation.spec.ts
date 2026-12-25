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
