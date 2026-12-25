import { expect, type Page } from "@playwright/test";

// These tests require the local account service. Its first request starts
// in a React effect, after the server-rendered controls have hydrated.
export async function openAtlas(page: Page, path: string) {
  const account = page.waitForResponse("**/api/account");
  await page.goto(path);
  expect((await account).status()).toBe(200);
}
