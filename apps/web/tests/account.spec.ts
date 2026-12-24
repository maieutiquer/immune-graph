import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

test.skip(
  process.env.TEST_DATABASE !== "1",
  "Requires an isolated test database",
);
// Login traces would capture session cookies and submitted passwords.
test.use({ trace: "off" });

const endpoint = "/api/account";

async function createAccount(page: Page, name: string) {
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

async function readAccount(page: Page) {
  const response = await page.request.get(endpoint);
  expect(response.status()).toBe(200);
  return response.json();
}

async function savePlace(page: Page) {
  const account = page.getByRole("dialog", { name: "Your account" });
  await expect(
    account.getByRole("button", { name: "Resume saved view" }),
  ).toHaveCount(0);
  await account.getByRole("button", { name: "Save my place" }).click();
  await expect(
    account.getByText("Place saved.", { exact: true }),
  ).toBeVisible();
  await expect(
    account.getByRole("button", { name: "Resume saved view" }),
  ).toBeVisible();
}

test("saved views are private and survive signing out and back in", async ({
  page,
  browser,
  baseURL,
  isMobile,
}) => {
  const place = "step=3&scene=2&topic=bcr";
  await page.goto("/?" + place + "&answer=1#private");
  const { email, password } = await createAccount(page, "Avery");
  const session = (await page.context().cookies()).find(({ name }) =>
    name.endsWith(".session_token"),
  );
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Lax");
  await savePlace(page);
  const saved = { user: { name: "Avery", email }, place };
  await expect(readAccount(page)).resolves.toMatchObject(saved);
  const foreign = await page.request.post(endpoint, {
    headers: { Origin: "https://unrelated.invalid" },
    data: { place: "step=2" },
  });
  expect(foreign.status()).toBe(403);
  await expect(readAccount(page)).resolves.toMatchObject(saved);
  const canonical = await page.request.post(endpoint, {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      place: place + "&answer=1&token=private",
      userId: "different-account",
    },
  });
  expect(canonical.status()).toBe(200);
  await expect(readAccount(page)).resolves.toEqual({
    ...saved,
    google: true,
    emailService: false,
    passwordLogin: true,
  });

  // Exercise a simultaneous, independent session once across the browser matrix.
  if (!isMobile) {
    const other = await browser.newPage({ baseURL });
    try {
      await other.goto("/?step=2");
      await expect(readAccount(other)).resolves.toMatchObject({
        user: null,
        place: null,
      });
      const second = await createAccount(other, "Morgan");
      await savePlace(other);
      await expect(readAccount(other)).resolves.toMatchObject({
        user: { email: second.email },
        place: "step=2",
      });
      await expect(readAccount(page)).resolves.toMatchObject(saved);
    } finally {
      await other.close();
    }
  }

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(readAccount(page)).resolves.toMatchObject({
    user: null,
    place: null,
  });
  const anonymous = await page.request.post(endpoint, {
    headers: { Origin: new URL(page.url()).origin },
    data: { place: "step=2" },
  });
  expect(anonymous.status()).toBe(401);

  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const login = page.getByRole("dialog", { name: "Sign in" });
  await login.getByLabel("Email", { exact: true }).fill(email);
  await login.getByLabel("Password", { exact: true }).fill(password);
  await login.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Resume saved view" }).click();
  await expect(page).toHaveURL("/?" + place);
  await expect(
    page.getByRole("heading", { name: "B-cell receptor" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Your account" }),
  ).toBeVisible();
});

test("Google sign-in starts a local callback flow without contacting Google", async ({
  page,
  context,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  await context.route("**/*", async (route) => {
    const target = new URL(route.request().url());
    if (target.origin === origin && target.pathname === endpoint) {
      await route.fulfill({
        json: {
          user: null,
          place: null,
          google: true,
          passwordLogin: false,
          emailService: false,
        },
      });
      return;
    }
    if (target.origin === origin) await route.continue();
    else
      await route.fulfill({ contentType: "text/plain", body: "Mock provider" });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in" });
  const google = dialog.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeVisible();
  await expect(dialog.getByLabel("Email", { exact: true })).toHaveCount(0);
  await expect(dialog.getByLabel("Password", { exact: true })).toHaveCount(0);
  await expect(dialog.getByText("Create account")).toHaveCount(0);
  await google.click();
  await expect(page).toHaveURL(
    /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/,
  );
  const params = new URL(page.url()).searchParams;
  expect(params.get("redirect_uri")).toBe(origin + "/api/auth/callback/google");
  expect(params.get("state")).toBeTruthy();
  expect(params.get("client_id")).toBeTruthy();
  expect(params.has("client_secret")).toBe(false);
});
