import { expect, test } from "@playwright/test";
import { answers } from "../app/journey.ts";

test("inspect the B cell, return to the journey and answer the question", async ({
  page,
}) => {
  await page.goto("/");
  const firstStep = page.getByText("Meet the players", { exact: true });
  await expect(firstStep).toBeVisible();
  await page
    .locator(".network")
    .getByRole("button", { name: "B cell", exact: true })
    .click();
  await expect(page).toHaveURL(/[?&]topic=bcell(?:&|$)/);
  await page.getByRole("button", { name: /view evidence/i }).click();
  const evidence = page.getByRole("dialog");
  await expect(evidence).toBeVisible();
  await expect(evidence.locator('a[href^="https://"]').first()).toBeVisible();
  await evidence.getByRole("button", { name: /close/i }).click();
  await expect(evidence).toBeHidden();
  await page.getByRole("button", { name: /resume journey/i }).click();
  await expect(firstStep).toBeVisible();

  for (const title of [
    "Capture the protein",
    "Display a fragment",
    "Recognise the pair",
    "Check your understanding",
  ]) {
    await page.getByRole("button", { name: /next step/i }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
  }

  await page.getByRole("radio", { name: answers[1] }).check();
  await page.getByRole("button", { name: /check answer/i }).click();
  await expect(page.getByText(/^Correct\b/)).toBeVisible();
});

test("a shared anatomy view restores the current step on reload", async ({
  page,
}) => {
  async function expectAnatomyStep() {
    await expect(
      page.getByText("Recognise the pair", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("T-cell zone", { exact: true })).toBeVisible();
    await expect(page.locator(".network")).toBeHidden();
  }

  await page.goto("/?step=4&view=anatomy");
  await expectAnatomyStep();
  await page.reload();
  await expectAnatomyStep();
});

test("find a receptor by synonym, share a detour and resume the original step", async ({
  page,
}) => {
  await page.goto("/?step=3");
  await page.getByRole("button", { name: "Search atlas" }).click();
  await page.getByRole("searchbox").fill("BCR");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /B-cell receptor/ })
    .click();
  await page.getByRole("button", { name: /See mechanism/ }).click();
  await expect(
    page.getByText("Protein antigen", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const url = await page
    .getByRole("textbox", { name: "Share link" })
    .inputValue();
  await page.goto(url);
  await expect(
    page.getByRole("heading", { name: "B-cell receptor" }),
  ).toBeVisible();
  await expect(
    page.getByText("Protein antigen", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume journey" }).click();
  await expect(
    page.getByRole("heading", { name: "Display a fragment" }),
  ).toBeVisible();
  await expect(
    page.getByText("Protein fragments", { exact: true }),
  ).toBeVisible();
});

test("a mechanism survives an anatomy detour and sharing excludes unrelated URL data", async ({
  page,
}) => {
  await page.goto("/?step=3&scene=2&topic=bcr&answer=1&extra=test#private");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const link = page.getByRole("textbox", { name: "Share link" });
  const expected = new URL("/?step=3&scene=2&topic=bcr", page.url()).href;
  await expect(link).toHaveValue(expected);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Anatomy", exact: true }).click();
  await expect(page.getByText("T-cell zone", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Mechanism", exact: true }).click();
  await expect(page).toHaveURL(expected);
  await expect(page.locator(".diagram image")).toHaveAttribute(
    "href",
    "/antigen.webp",
  );
});

test("vector artwork is loaded, preserved on reload and used in capture", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Vector" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Vector" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator('.network image[href$=".svg"]')).toHaveCount(3);
  await expect
    .poll(() =>
      page
        .locator(".topics img")
        .evaluateAll((imgs) =>
          imgs.every((el) => (el as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(
    page.getByRole("heading", { name: "Capture the protein" }),
  ).toBeVisible();
  await expect(page.locator(".diagram image")).toHaveAttribute(
    "href",
    "/antigen.svg",
  );
});

test("feedback allows retry and an unanswered quiz is restored on restart", async ({
  page,
}) => {
  await page.goto("/?step=5");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("status")).toContainText("Try again");
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Restart journey" }).click();
  await expect(
    page.getByRole("heading", { name: "Meet the players" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Step 5:/ }).click();
  await expect(
    page.getByRole("button", { name: "Check answer" }),
  ).toBeDisabled();
});

test("production documents use a fresh script nonce and hydrate under CSP", async ({
  page,
}) => {
  const violations: string[] = [];
  page.on("console", (event) => {
    if (/violates.*content security policy/i.test(event.text()))
      violations.push(event.text());
  });
  async function load() {
    const response = await page.goto("/");
    const headers = response!.headers();
    const nonce = /'nonce-([^']+)'/.exec(
      headers["content-security-policy"],
    )?.[1];
    expect(nonce).toBeTruthy();
    expect(headers["cache-control"]).toContain("no-store");
    const nonces = await page
      .locator("script:not([src])")
      .evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLScriptElement).nonce),
      );
    expect(nonces.length).toBeGreaterThan(0);
    expect(nonces.every((n) => n === nonce)).toBe(true);
    return nonce;
  }
  const first = await load();
  expect(await load()).not.toBe(first);
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(
    page.getByRole("heading", { name: "Capture the protein" }),
  ).toBeVisible();
  expect(violations).toEqual([]);
});
