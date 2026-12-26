import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { claims } from "@repo/knowledge-base";

import { withAccountRefresh } from "./account-refresh";

test.use({ reducedMotion: "reduce", trace: "off" });

async function audit(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  // Report only rule IDs and selectors. Never print account form contents.
  expect
    .soft(
      violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((n) => n.target),
      })),
      screen,
    )
    .toEqual([]);
}

test("atlas, dialogs and missing page meet automated WCAG checks", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  await expect(
    page.getByRole("heading", { name: "Meet the players" }),
  ).toBeVisible();
  await audit(page, "atlas");
  await page.getByRole("button", { name: "Help and about" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await audit(page, "help and privacy");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Reply to Protein" }).click();
  const chat = page.getByRole("dialog", { name: "Cast chat" });
  await audit(page, "cast chat before reply");
  await chat.getByRole("button", { name: "Read the small print." }).click();
  await audit(page, "cast chat with reply");
  await chat.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: /view evidence/i }).click();
  const evidence = page.getByRole("dialog", { name: "Evidence" });
  await expect(evidence).toBeVisible();
  await audit(page, "evidence");
  // The same book supplies several distinct passages in this lesson.
  for (const id of ["C-001", "C-002"]) {
    const claim = claims[id]!;
    const article = evidence
      .getByRole("article")
      .filter({ hasText: claim.text });
    await expect(
      article.getByRole("heading", { level: 3 }),
    ).toHaveAccessibleName(claim.text);
    const source = article.getByRole("link", { name: /opens in a new tab/ });
    await expect(source).toHaveAccessibleName(
      claim.source + " " + claim.locator + " (opens in a new tab)",
    );
    await expect(source).toHaveAttribute("href", claim.url);
    await expect(
      article.getByRole("link", { name: "Where " + id + " is used" }),
    ).toHaveAttribute("href", "/evidence?claim=" + id);
  }
  await expect(evidence.getByText(/^Source passages checked/)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(evidence.getByRole("link").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(evidence).toBeHidden();
  await expect(
    page.getByRole("button", { name: /view evidence/i }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in" });
  await expect(dialog.getByLabel("Email", { exact: true })).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription(/Save your place/);
  await audit(page, "sign-in");
  await dialog.getByLabel("Password", { exact: true }).focus();
  await expect(dialog.locator(".book-blink")).toBeVisible();
  await dialog.getByLabel("Email", { exact: true }).focus();
  await expect(dialog.locator(".book-blink")).toBeHidden();
  await dialog.getByRole("button", { name: "Create account" }).click();
  const signup = page.getByRole("dialog", { name: "Create account" });
  await expect(signup.getByLabel("Name", { exact: true })).toBeVisible();
  await audit(page, "signup");
  await page.goto("/missing");
  await expect(
    page.getByRole("heading", { name: "View not found" }),
  ).toBeVisible();
  await audit(page, "missing page");
  await page.getByText("Ask Atlas what happened").click();
  await expect(page.getByText(/holding myself upside down/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open Immune Routes" }),
  ).toHaveAttribute("href", "/");
});

test("the journey directory and study overview meet automated WCAG checks", async ({
  page,
}) => {
  await page.goto("/?journey=organs");
  await expect(
    page.getByRole("region", { name: "Journey overview" }),
  ).toBeVisible();
  await audit(page, "study overview");
  await page.getByRole("button", { name: "Journeys", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Guided journeys" }),
  ).toBeVisible();
  await audit(page, "journey directory");
});

test("network, focused scenes and scene selection meet automated WCAG checks", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?map=all"));
  await audit(page, "full map");
  await page.locator(".directory .index-items button").first().click();
  await expect(page.locator(".wn-link").first()).toBeVisible();
  const connection = page.locator(".wn-link").first();
  await expect(connection).toHaveAccessibleDescription(
    "View supporting passages and limits.",
  );
  await connection.press("Enter");
  const evidence = page.getByRole("dialog", { name: "Connection evidence" });
  await expect(evidence).toHaveAccessibleDescription(
    (await connection.getAttribute("aria-label"))!.replace(
      ", connection evidence",
      "",
    ),
  );
  await page.keyboard.press("Escape");
  await expect(connection).toBeFocused();
  await audit(page, "neighbourhood");
  for (const name of ["Anatomy", "Mechanism"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator(".diagram [data-focus]").first()).toBeVisible();
    await audit(page, name);
    await page.locator(".place").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await audit(page, name + " scenes");
    await page.keyboard.press("Escape");
  }
});

test("public notices are readable from the atlas without an account", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  for (const [label, path, heading] of [
    ["Engineering case study", "/engineering", "Engineering case study"],
    ["Study guide", "/guide", "Immunology study guide"],
    ["Privacy", "/privacy", "Privacy Policy"],
    ["Cookie settings", "/privacy#storage", "Cookies and browser storage"],
    ["Terms", "/terms", "Terms of Service"],
    ["Contact", "/contact", "Contact"],
    ["Scientific standards", "/science", "Scientific standards"],
    ["Evidence index", "/evidence", "Scientific evidence index"],
  ] as const) {
    const link = page
      .getByRole("contentinfo")
      .getByRole("link", { name: label, exact: true });
    await expect(link).toHaveAttribute("href", path);
    await link.click();
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
    await expect(page.locator("head title")).toHaveCount(1);
    if (!path.includes("#"))
      await expect(page).toHaveTitle(heading + " · Immune Routes");
    else await expect(page.locator("#storage")).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (!path.includes("#")) await audit(page, label);
  }
  await page.getByRole("link", { name: "Open atlas" }).click();
  await expect(page).toHaveTitle(
    "Immune Routes — Interactive immunology atlas",
  );
});

test("readers can bypass the full list and hear network and scene matches", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?map=all"));
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to network directory" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Immune network" }),
  ).toBeFocused();
  const filter = page.getByRole("searchbox", { name: "Filter network" });
  await filter.fill("no-such-cell");
  await expect(page.getByRole("status")).toHaveText("No matches in cells.");
  await expect(filter).toHaveAttribute("aria-controls", "network-results");
  await expect(
    page.getByRole("heading", { name: "No matches in cells.", level: 2 }),
  ).toHaveId("network-results");
  await filter.clear();
  await expect(page.getByRole("status")).toHaveText(/\d+ results/);
  await filter.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to Resume journey" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Resume journey" }),
  ).toBeFocused();
  await expect(page).toHaveURL("/?map=all");
  await page
    .getByRole("link", { name: "Skip to interactive atlas" })
    .press("Enter");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Network", exact: true }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Anatomy", exact: true })
    .press("Enter");
  const scenes = page.getByRole("searchbox", { name: "Filter scenes" });
  await scenes.fill("no-such-place");
  await expect(page.getByRole("dialog").getByRole("status")).toContainText(
    "No scenes match",
  );
  await expect(scenes).toBeFocused();
  await expect(scenes).toHaveAttribute("aria-controls", "scene-results");
  await expect(
    page.getByRole("heading", { name: /No scenes match/, level: 3 }),
  ).toHaveId("scene-results");
});

test("checking an answer gives keyboard focus to feedback", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?step=5"));
  const result = page.getByRole("status");
  // Catch even brief insertions that readers can queue between renders.
  const messages = await result.evaluateHandle((node) => {
    const seen: string[] = [];
    new MutationObserver((changes) => {
      for (const change of changes)
        for (const child of change.addedNodes)
          if (child instanceof HTMLElement && child.matches("strong"))
            seen.push(child.textContent.trim());
    }).observe(node, { childList: true });
    return seen;
  });
  for (const [index, message] of ["Try again", "Correct!"].entries()) {
    await page.getByRole("radio").nth(index).press("Space");
    await page.getByRole("button", { name: "Check answer" }).press("Enter");
    await expect(result).toContainText(message);
    await expect(result).toHaveAttribute("aria-live", "off");
    await expect(result).toBeFocused();
    await expect(result).toBeInViewport();
  }
  expect(await messages.jsonValue()).toEqual(["Try again", "Correct!"]);
});

test("a delayed quiz response is announced without pulling focus back", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?step=5"));
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) => url.pathname === "/_.data",
    async (route) => {
      await pending;
      await route.continue();
    },
    { times: 1 },
  );
  const button = page.getByRole("button", { name: "Check answer" });
  const evidence = page.getByRole("button", { name: "View evidence" });
  const result = page.getByRole("status");
  await page.getByRole("radio").first().press("Space");
  try {
    await button.press("Enter");
    await expect(button).toBeDisabled();
    await evidence.focus();
    await expect(result).toHaveAttribute("aria-live", "polite");
  } finally {
    release();
  }
  await expect(result).toContainText("Try again");
  await expect(evidence).toBeFocused();
});

test("sharing reports success and offers manual copy when the clipboard is blocked", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/?step=2"));
  const share = page.getByRole("button", { name: "Share", exact: true });
  const dialog = page.getByRole("dialog");
  const copy = dialog.getByRole("button", { name: "Copy link" });
  const status = dialog.getByRole("status");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async () => {} },
      configurable: true,
    });
  });
  await share.press("Enter");
  await copy.press("Enter");
  await expect(status).toHaveText("Link copied");
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    document.execCommand = () => false;
  });
  await share.press("Enter");
  await copy.press("Enter");
  await expect(status).toContainText("Copy the selected link");
  const field = dialog.getByRole("textbox", { name: "Share link" });
  await expect(field).toBeFocused();
  expect(
    await field.evaluate(
      (el: HTMLInputElement) =>
        el.selectionStart === 0 && el.selectionEnd === el.value.length,
    ),
  ).toBe(true);
});

test("contrast themes distinguish current steps, frames and views", async ({
  page,
}) => {
  await page.emulateMedia({
    forcedColors: "active",
    reducedMotion: "no-preference",
  });
  await withAccountRefresh(page, () => page.goto("/?step=2"));
  const progress = page.locator(".progress button");
  const marker = (index: number) =>
    progress.nth(index).evaluate((el) => {
      const style = getComputedStyle(el, "::before");
      return [style.borderStyle, style.height];
    });
  expect(await marker(0)).toEqual(["solid", "5px"]);
  expect(await marker(1)).toEqual(["solid", "10px"]);
  await page.getByRole("button", { name: "Pause animation" }).click();
  const active = page.locator(".chapters [aria-pressed=true] span");
  const idle = page.locator(".chapters [aria-pressed=false] span").first();
  await expect(active).toHaveCSS("height", "10px");
  await expect(idle).toHaveCSS("border-style", "solid");
  const [ink, paper] = await idle.evaluate((el) => {
    const style = getComputedStyle(el);
    return [style.borderColor, style.backgroundColor] as const;
  });
  expect(ink).not.toBe(paper);
  await expect(active).toHaveCSS("background-color", ink);
  await expect(active.locator("i")).toHaveCSS("background-color", paper);
  await expect(page.locator(".switch [aria-pressed=true]")).toHaveCSS(
    "text-decoration-line",
    "underline",
  );
});

test("study guide links open the corresponding atlas journeys", async ({
  page,
}) => {
  await page.goto("/guide");
  await expect(page.getByRole("main")).toBeVisible();
  await withAccountRefresh(page, () =>
    page.getByRole("link", { name: /^Complement →/ }).click(),
  );
  await expect(page).toHaveURL("/?journey=complement");
  await expect(page.locator("h1")).toHaveText("Complement");
  const metadata = page.locator('head script[type="application/ld+json"]');
  await expect(metadata).toHaveCount(1);
  const data = await metadata.textContent();
  expect(data).toContain("LearningResource");
  expect(data).toContain("#term-c3b");
});

test("readers can follow the engineering case study back to the saved step", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/engineering");
  for (const title of ["Release history", "Engineering case study"]) {
    await page.getByRole("link", { name: title, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await audit(page, title);
  }
  await withAccountRefresh(page, () =>
    page.getByRole("link", { name: "Open the detour" }).click(),
  );
  await page.getByRole("button", { name: "Resume journey" }).click();
  await expect(page).toHaveURL("/?journey=complement&step=4");
});
