import { randomUUID } from "node:crypto";

import { expect, type Page } from "@playwright/test";

export async function createAccount(page: Page, name: string) {
  const credentials = {
    email: `${randomUUID()}@example.com`,
    password: `Atlas demo! ${randomUUID()}`,
  };
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Sign in" })
    .getByRole("button", { name: "Create account" })
    .click();
  const form = page.getByRole("dialog", { name: "Create account" });
  await form.getByLabel("Name", { exact: true }).fill(name);
  await form.getByLabel("Email", { exact: true }).fill(credentials.email);
  await form.getByLabel("Password", { exact: true }).fill(credentials.password);
  await form.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("dialog", { name: "Your account" }),
  ).toBeVisible();
  return credentials;
}
