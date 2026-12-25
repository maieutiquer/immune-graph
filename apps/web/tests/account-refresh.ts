import { expect, type Page } from "@playwright/test";

// Loading the atlas and closing the account dialog both trigger a refresh
// from a React effect. Register before acting so fast responses aren't missed.
export async function withAccountRefresh(
  page: Page,
  action: () => Promise<unknown>,
) {
  const [account] = await Promise.all([
    page.waitForResponse("**/api/account"),
    action(),
  ]);
  expect(account.status()).toBe(200);
}
