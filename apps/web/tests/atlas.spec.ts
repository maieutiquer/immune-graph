import { expect, type Locator, test } from "@playwright/test";
import { entries, studies } from "@repo/knowledge-base";

import { answers } from "../app/journey.ts";
import { quizLines } from "../app/margins.ts";

// A sized outer SVG can still be blank if the symbol is missing or has no geometry.
async function expectArtwork(scope: Locator, id: string, minimumSize: number) {
  const instance = scope.locator(`svg[data-artwork="${id}"] use`);
  await expect(instance).toBeVisible();
  const { symbol, size } = await instance.evaluate((node) => {
    const href = node.getAttribute("href") ?? "";
    const target = document.getElementById(href.slice(1));
    const rect = node.getBoundingClientRect();
    return {
      symbol: href.startsWith("#") && target instanceof SVGSymbolElement,
      size: Math.min(rect.width, rect.height),
    };
  });
  expect(symbol, id).toBe(true);
  expect(size, id).toBeGreaterThan(minimumSize);
}

test("cast commentary follows the lesson and can be muted without changing the science", async ({
  page,
}) => {
  await page.goto("/");
  const cast = page.getByRole("figure", { name: "Fictional dialogue" });
  const toggle = page.getByRole("button", { name: "Cast commentary" });
  const next = page.getByRole("button", { name: "Next step" });
  await expect(cast).toContainText("Protein");
  await next.click();
  await expect(cast).toContainText("B cell");
  await toggle.press("Space");
  await expect(cast).toHaveCount(0);
  await expect(page).toHaveURL("/?step=2");
  await next.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(cast).toHaveCount(0);
  const explanation = page.getByText(/The B cell breaks the captured protein/);
  await expect(explanation).toBeVisible();
  await toggle.click();
  await expect(cast).toContainText("Peptide");
  await expect(explanation).toBeVisible();
  await page.getByRole("button", { name: "Anatomy", exact: true }).click();
  await expect(cast).toContainText("follicle");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Return to step 3" }).click();
  await next.click();
  await expect(cast).toContainText("MHC II");
  await page.getByRole("button", { name: /T-cell priming/ }).click();
  await expect(cast).toContainText("prequel");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Resume journey" }).click();
  await expect(cast).toContainText("MHC II");
  await next.click();
  await expect(page.getByRole("radio")).toHaveCount(3);
  await expect(cast).toContainText("no-spoilers");
  await toggle.click();
  await expect(cast).toHaveCount(0);
  await expect(page.getByRole("radio")).toHaveCount(3);
});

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
  const action = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/_.data",
  );
  await page.getByRole("button", { name: /check answer/i }).click();
  const result = await action;
  expect(result.status()).toBe(200);
  expect(result.request().postDataJSON()).toEqual({ answer: "1" });
  const feedback = page.getByRole("status");
  await expect(feedback).toContainText("Correct!");
  await expect(feedback).toContainText("MHC II");
  await expect(page).toHaveURL("/?step=5");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Share link" })).toHaveValue(
    page.url(),
  );
  await page.reload();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Check answer" }),
  ).toBeDisabled();
});

test("Escape and backdrop clicks dismiss a dialog without losing the step", async ({
  page,
}) => {
  await page.goto("/?step=3");
  const share = page.getByRole("button", { name: "Share", exact: true });
  const dialog = page.getByRole("dialog");
  await share.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(share).toBeFocused();
  await share.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\?step=3$/);
});

test("search treats spaces, hyphens and en dashes alike and restores keyboard focus", async ({
  page,
}) => {
  await page.goto("/?step=3");
  const search = page.getByRole("button", { name: "Search atlas" });
  await search.press("Enter");
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("searchbox");
  await expect(input).toBeFocused();
  for (const [query, title] of [
    [" MHC-II ", "MHC II"],
    ["T  cell zone", "T–B border"],
    ["T–cell receptor", "T-cell receptor"],
  ] as const) {
    await input.fill(query);
    await expect(dialog.getByText(title, { exact: true })).toBeVisible();
  }
  // Chrome consumes Escape to clear a non-empty native search input first.
  await input.clear();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(search).toBeFocused();
  await expect(page).toHaveURL("/?step=3");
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

test("both highlighted anatomy cells are in the keyboard tab order", async ({
  page,
}) => {
  await page.goto("/?step=4&view=anatomy");
  const node = page.getByRole("group", { name: "Lymph node cross-section" });
  const bCell = node.getByRole("button", { name: "B cell", exact: true });
  const helper = node.getByRole("button", { name: "Helper T cell" });
  await page.locator(".place").press("Tab");
  await expect(bCell).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/?step=4&view=anatomy&topic=bcell");
  await bCell.press("Tab");
  await expect(helper).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page).toHaveURL("/?step=4&view=anatomy&topic=tcell");
  await page.getByRole("button", { name: "Resume journey" }).click();
  await expect(page).toHaveURL("/?step=4");
});

test("zoomed artwork remains clickable after dragging the background", async ({
  page,
}) => {
  await page.goto("/?step=2");
  const diagram = page.locator(".diagram");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByTitle("Reset zoom")).toHaveText("125%");
  await expect(diagram).toHaveCSS("scale", "1.25");
  const viewport = await page.locator(".viewport").boundingBox();
  const before = await diagram.boundingBox();
  if (!viewport || !before) throw new Error("Missing atlas geometry");
  await page.mouse.move(viewport.x + 12, viewport.y + 12);
  await page.mouse.down();
  await page.mouse.move(viewport.x + 52, viewport.y + 36, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => (await diagram.boundingBox())?.x)
    .toBeCloseTo(before.x + 40, 0);
  await expect(page).toHaveURL("/?step=2");
  // Hit the drawing itself, which shares its keyboard target with the label.
  await diagram.locator('svg[data-artwork="antigen"]').click();
  await expect(page).toHaveURL("/?step=2&topic=antigen");
  await expect(page.getByTitle("Reset zoom")).toHaveText("125%");
});

test.describe("touchscreen atlas", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("taps select each cell at the zoomed lymph node border", async ({
    page,
  }) => {
    await page.goto("/?view=anatomy");
    await page.getByRole("button", { name: "Zoom in" }).tap();
    const node = page.getByRole("group", { name: "Lymph node cross-section" });
    await node.getByRole("button", { name: "B cell", exact: true }).tap();
    await expect(page).toHaveURL("/?view=anatomy&topic=bcell");
    await node.getByRole("button", { name: "Helper T cell" }).tap();
    await expect(page).toHaveURL("/?view=anatomy&topic=tcell");
  });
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
  await page.goto(
    "/?step=3&scene=2&topic=bcr&art=vector&answer=1&extra=test#private",
  );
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
  await expectArtwork(page.locator(".diagram"), "antigen", 30);
});

test("the network, library and capture scene share working SVG symbols", async ({
  page,
}) => {
  const rasterRequests: string[] = [];
  page.on("request", (request) => {
    if (/\.(webp|png|jpe?g|gif|avif)$/i.test(new URL(request.url()).pathname)) {
      rasterRequests.push(request.url());
    }
  });
  const response = await page.goto("/");
  const html = await response!.text();
  const network = page.locator(".network");
  const players = [
    ["bcell", "B cell"],
    ["tcell", "Helper T cell"],
    ["antigen", "Protein antigen"],
  ] as const;
  for (const [id, label] of players) {
    expect(html).toContain(`data-artwork="${id}"`);
    const button = network.getByRole("button", { name: label, exact: true });
    await expect(button).toHaveAttribute("tabindex", "0");
    await expectArtwork(button, id, 30);
    await expectArtwork(page.locator("aside .topics"), id, 15);
  }

  await page.getByRole("button", { name: "Library", exact: true }).click();
  const library = page.getByRole("dialog", { name: "Atlas library" });
  await expect(library).toBeVisible();
  for (const [id] of players) await expectArtwork(library, id, 15);
  const { duplicates, unresolved } = await page.evaluate(() => {
    const ids = Array.from(
      document.querySelectorAll("[id]"),
      (node) => node.id,
    );
    const refs = Array.from(
      document.querySelectorAll("use"),
      (node) => node.href.baseVal,
    );
    return {
      duplicates: ids.filter((id, i) => ids.indexOf(id) !== i),
      unresolved: refs.filter(
        (href) =>
          !href.startsWith("#") || !document.getElementById(href.slice(1)),
      ),
    };
  });
  expect(duplicates).toEqual([]);
  expect(unresolved).toEqual([]);
  await library.getByRole("button", { name: /^Helper T cell/ }).click();
  await expect(page).toHaveURL(/[?&]topic=tcell\b/);
  await page.getByRole("button", { name: "Resume journey" }).click();
  await network.getByRole("button", { name: "Protein antigen" }).press("Enter");
  await expect(page).toHaveURL(/[?&]topic=antigen\b/);
  await page.getByRole("button", { name: "Resume journey" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(
    page.getByRole("heading", { name: "Capture the protein" }),
  ).toBeVisible();
  const capture = page.locator(".diagram");
  await expectArtwork(capture, "antigen", 30);
  await capture.getByRole("button", { name: "Protein antigen" }).click();
  await expect(page).toHaveURL(/[?&]topic=antigen\b/);
  expect(rasterRequests).toEqual([]);
});

test("a failed quiz request keeps the answer and current view for retry", async ({
  page,
}) => {
  const view = "/?step=5&view=anatomy";
  await page.goto(view);
  const answer = page.getByRole("radio", { name: answers[1] });
  await answer.check();
  await page.route(
    (url) => url.pathname === "/_.data",
    (route) => route.abort("failed"),
    { times: 1 },
  );
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("status")).toContainText(
    "couldn’t check your answer",
  );
  await expect(answer).toBeChecked();
  await expect(page).toHaveURL(view);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("status")).toContainText("Correct!");
  await expect(page).toHaveURL(view);
});

test("feedback allows retry and an unanswered quiz is restored on restart", async ({
  page,
}) => {
  await page.goto("/?step=5");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("status")).toContainText("Try again");
  await expect(page.locator(".award")).toHaveCount(0);
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.locator(".award")).toBeVisible();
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
  page.on("pageerror", (error) => violations.push(error.message));
  page.on("console", (event) => {
    if (
      /violates.*content security policy|hydration failed|react error #418/i.test(
        event.text(),
      )
    )
      violations.push(event.text());
  });
  async function load() {
    const response = await page.goto("/");
    const headers = response!.headers();
    const nonce = /'nonce-([^']+)'/.exec(
      headers["content-security-policy"] ?? "",
    )?.[1];
    expect(nonce).toBeTruthy();
    expect(headers["cache-control"]).toContain("no-store");
    const nonces = await page
      // React Router emits inert JSON-LD data blocks separately from executable scripts.
      .locator('script:not([src]):not([type="application/ld+json"])')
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

test("join a journey, inspect its evidence and resume from a different subject", async ({
  page,
}) => {
  await page.goto("/?step=3");
  await page.getByRole("button", { name: "Journeys", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Complement / })
    .click();
  await expect(page).toHaveURL("/?journey=complement");
  await page
    .getByRole("region", { name: "Journey overview" })
    .getByRole("button", { name: /C3b/ })
    .click();
  await expect(page).toHaveURL("/?journey=complement&step=4");
  await page.getByRole("button", { name: "View evidence" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("link").first()).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  await dialog.getByRole("button", { name: "Close" }).click();
  await page
    .getByRole("complementary")
    .getByRole("button", { name: /Phagocytosis/ })
    .click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Phagocytosis" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume journey" }).click();
  await expect(page).toHaveURL("/?journey=complement&step=4");
  await page.getByRole("button", { name: "All steps" }).click();
  await dialog
    .getByRole("button", { name: /Check your understanding/ })
    .click();
  await expect(page).toHaveURL("/?journey=complement&step=7");
});

const quizIntros = new Map(quizLines);

test("the complement quiz distinguishes the two C5 fragments and suggests a related question", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/?journey=complement&step=7");
  const submit = page.getByRole("button", { name: "Check answer" });
  for (const [choice, hint] of [
    ["C5a", "C5a helps recruit phagocytes"],
    ["C5b", "C5b starts assembly of a membrane pore"],
  ] as const) {
    await page.getByRole("radio", { name: choice }).check();
    await submit.click();
    await expect(page.getByRole("status")).toContainText(hint);
    await expect(page.getByRole("status")).not.toContainText("C3b");
    await expect(page.getByRole("heading", { name: "Takeaway" })).toHaveCount(
      0,
    );
  }
  await page.getByRole("radio", { name: "C3b" }).check();
  await submit.click();
  await expect(
    page.getByText(/A tag alone does not guarantee uptake/),
  ).toBeVisible();
  const next = page.getByRole("button", {
    name: /Next · Keeping complement in check/,
  });
  await expect(next).toContainText("How do our cells limit damage");
  await next.click();
  await expect(page).toHaveURL("/?journey=complement-control");
});

// Keep each section within the browser test budget as the atlas grows.
for (const section of new Set(studies.map((study) => study.section))) {
  test(
    "the server grades each journey and explains the correct answer in " +
      section,
    async ({ page }) => {
      for (const study of studies.filter(
        (study) => study.section === section,
      )) {
        const url =
          "/?journey=" + study.id + "&step=" + (study.topics.length + 1);
        await page.goto(url);
        await expect(page.getByRole("figure")).toContainText(
          quizIntros.get(study.id)!,
        );
        const submit = page.getByRole("button", { name: "Check answer" });
        await page
          .getByRole("radio")
          .nth((study.quiz.answer + 1) % 3)
          .check();
        await submit.click();
        await expect(page.getByRole("status")).toContainText("Try again");
        await page.getByRole("radio").nth(study.quiz.answer).check();
        await submit.click();
        await expect(page.getByRole("status")).toContainText(
          "Correct! " + entries[study.quiz.topic]!.description,
        );
        await expect(page).toHaveURL(url);
      }
    },
  );
}

test("detours within the current journey and into an illustration preserve the return step", async ({
  page,
}) => {
  const original = "/?journey=presentation&step=3";
  await page.goto(original);
  const journey = page.getByRole("complementary");
  await page.getByRole("button", { name: "Search atlas" }).click();
  await page.getByRole("searchbox").fill("Dendritic cell");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Dendritic cell/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Dendritic cell" }),
  ).toBeVisible();
  await expect(journey.getByRole("button", { name: /Join / })).toHaveCount(0);
  await journey.getByRole("button", { name: "Resume journey" }).click();
  await expect(page).toHaveURL(original);
  await journey.getByRole("button", { name: /MHC II/ }).click();
  await page.getByRole("button", { name: "See mechanism" }).click();
  await expect(page.locator(".diagram")).toBeVisible();
  await page.getByRole("button", { name: "Resume journey" }).click();
  await expect(page).toHaveURL(original);
  await page.getByRole("button", { name: "Journeys", exact: true }).click();
  await expect(
    page.getByRole("dialog").locator("[aria-current=true]"),
  ).toContainText("Finding infected cells");
});

test("a basophil search opens the cell and its mouse study keeps its scope", async ({
  page,
}) => {
  await page.goto("/?journey=helpers&step=2");
  await page.getByRole("button", { name: "Search atlas" }).click();
  await page.getByRole("searchbox").fill("Basophil");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /\bBasophil\b/ })
    .click();
  const panel = page.getByRole("complementary");
  await panel
    .getByRole("button", { name: /Join Innate cells in conversation/ })
    .click();
  await expect(page).toHaveURL("/?journey=innate-signals&step=4");
  await panel.getByRole("button", { name: "Next step" }).click();
  await expect(panel.locator(".lesson-explanation")).toContainText("mouse");
  await panel.getByRole("button", { name: "View evidence" }).click();
  const evidence = page.getByRole("dialog", { name: "Evidence" });
  await expect(evidence.getByRole("article")).toContainText("mouse");
  await expect(evidence.getByRole("article")).toContainText("in cell culture");
  await expect(
    evidence.getByRole("link", { name: /Kim et al/ }),
  ).toHaveAttribute("href", "https://pubmed.ncbi.nlm.nih.gov/25156365/");
  await evidence.getByRole("link", { name: "Where C-408 is used" }).click();
  await expect(page).toHaveURL("/evidence?claim=C-408");
  await expect(page.getByRole("heading", { name: "C-408" })).toBeVisible();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`motion preference: ${reducedMotion}`, () => {
    test.use({ reducedMotion });

    test("diagram selection and navigation respect the motion preference", async ({
      page,
    }) => {
      await page.goto("/");
      const cell = page
        .locator(".network")
        .getByRole("button", { name: "B cell", exact: true });
      await cell.click();
      await expect(cell).toHaveAttribute("aria-current", "true");
      await page.mouse.move(0, 0);
      await expect(cell.locator(".reticle")).toHaveCSS("opacity", "1");
      // Even a sustained press near the edge must finish on the same button.
      await page.getByRole("button", { name: "Resume journey" }).click({
        position: { x: 3, y: 24 },
        delay: 150,
      });
      await page.getByRole("button", { name: "Next step" }).press("Enter");
      await expect(page).toHaveURL("/?step=2");
      const scene = page.locator(".diagram > svg");
      const cast = page.getByRole("figure").locator("svg");
      const zoom = page.locator(".diagram");
      if (reducedMotion === "reduce") {
        await expect(scene).toHaveCSS("animation-name", "none");
        await expect(cast).toHaveCSS("animation-name", "none");
        await expect(zoom).toHaveCSS("transition-duration", "0s");
      } else {
        await expect(scene).not.toHaveCSS("animation-name", "none");
        await expect(cast).not.toHaveCSS("animation-name", "none");
        await expect(zoom).not.toHaveCSS("transition-duration", "0s");
      }
    });
  });
}
