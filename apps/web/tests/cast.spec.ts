import { expect, test } from "@playwright/test";

import { scripts } from "../app/cast-scripts";
import { withAccountRefresh } from "./account-refresh";

test("the script follows the lesson but each exchange stays in its own scene", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  const chat = page.getByRole("dialog", { name: "Cast chat" });
  const reply = page.getByRole("button", { name: "Reply to Protein" });
  await reply.press("Enter");
  await chat
    .getByRole("button", { name: "Read the small print." })
    .press("Space");
  await expect(chat).toContainText("Nothing about leaving.");
  await chat.getByRole("button", { name: "Previous script" }).click();
  await expect(chat).toContainText("The awards show");
  await expect(chat).not.toContainText("Nothing about leaving.");
  await chat.getByRole("button", { name: "Who’s the competition?" }).click();
  await expect(chat).toContainText("A fitted sheet.");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(chat).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(reply).toBeFocused();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("button", { name: "Next script" }),
  ).toHaveAttribute("aria-label", /The awards show/);
  await reply.click();
  await chat.getByRole("button", { name: "Close" }).click();
  await expect(reply).toBeFocused();
  await reply.click();
  await expect(chat).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(chat).toBeHidden();
  await expect(reply).toBeFocused();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.getByRole("figure")).toContainText("Best Capture");
  await page.getByRole("button", { name: "Next script" }).click();
  await expect(page.getByRole("figure")).toContainText("already attached");
  await page.getByRole("button", { name: "Cast commentary" }).click();
  await expect(
    page.getByRole("button", { name: /Reply to|Next script/ }),
  ).toHaveCount(0);
  await expect(page).toHaveURL("/?step=2");
});

test("both punchlines work in every script and leave the lesson URL alone", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  const speakers = ["antigen", "bcell", "peptide", "mhc"] as const;
  const chat = page.getByRole("dialog", { name: "Cast chat" });
  for (const speaker of speakers) {
    const url = page.url();
    await page.getByRole("button", { name: /Reply to/ }).click();
    for (const script of scripts) {
      const scene = script[speaker];
      await expect(chat).toContainText(scene.line);
      await expect(chat).toContainText(scene.aside);
      for (const [text, , punchline] of scene.replies) {
        const button = chat.getByRole("button", { name: text, exact: true });
        await button.click();
        await expect(chat).toContainText(punchline);
        await expect(button).toHaveAttribute("aria-pressed", "true");
      }
      await chat.getByRole("button", { name: "Next script" }).click();
    }
    await chat.getByRole("button", { name: "Close" }).click();
    await expect(page).toHaveURL(url);
    await page.getByRole("button", { name: "Next step" }).click();
  }
  await expect(page.getByRole("radio")).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: /Reply to|Next script/ }),
  ).toHaveCount(0);
});

test("returning to evidence through history closes chat but keeps the script", async ({
  page,
}) => {
  await withAccountRefresh(page, () => page.goto("/"));
  await page.getByRole("button", { name: "View evidence" }).click();
  const evidence = page.getByRole("dialog", { name: "Evidence" });
  await evidence.getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Next script" }).click();
  await page.getByRole("button", { name: "Reply to Protein" }).click();
  await expect(page.getByRole("dialog", { name: "Cast chat" })).toBeVisible();
  await page.goForward();
  await expect(evidence).toBeVisible();
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  await page.goBack();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.getByRole("figure")).toContainText("group project");
});

test("the atlas shares the mute setting and stays out of reference detours", async ({
  page,
}) => {
  await withAccountRefresh(page, () =>
    page.goto("/?journey=inflammation&step=3"),
  );
  const aside = page.getByRole("figure", { name: "Fictional dialogue" });
  await expect(aside).toContainText("This meeting could have been a cytokine.");
  await page.getByRole("button", { name: "Cast commentary" }).click();
  await expect(aside).toHaveCount(0);
  await page.getByRole("button", { name: "Journeys", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Linked recognition" })
    .click();
  await expect(page).toHaveURL("/");
  await expect(aside).toHaveCount(0);
  await page.getByRole("button", { name: "Cast commentary" }).click();
  await expect(aside).toContainText("Protein");
  await page.getByRole("button", { name: "Search atlas..." }).click();
  await page.getByRole("searchbox").fill("cytokines");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Cytokines/ })
    .click();
  await expect(page.getByRole("heading", { name: "Cytokines" })).toBeVisible();
  await expect(aside).toHaveCount(0);
});
