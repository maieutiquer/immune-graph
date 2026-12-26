import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

import { withAccountRefresh } from "./account-refresh";
import { createAccount } from "./create-account";

test.skip(
  process.env.TEST_DATABASE !== "1",
  "Requires an isolated test database",
);
// Login traces would capture session cookies and submitted passwords. Retrying
// a failed sign-up would also consume another attempt in the shared test DB.
test.use({ trace: "off", screenshot: "off", video: "off" });
test.describe.configure({ retries: 0 });

const endpoint = "/api/account";

async function readAccount(page: Page) {
  const response = await page.request.get(endpoint);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "cache-control": "private, no-store",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
  });
  expect(response.headers()["strict-transport-security"]).toBeUndefined();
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
  viewport,
}) => {
  const place = "step=3&scene=2&topic=bcr";
  await page.goto("/?" + place + "&answer=1#private");
  const { email, password } = await createAccount(page, "Avery");
  const session = (await page.context().cookies()).find(({ name }) =>
    name.endsWith(".session_token"),
  );
  const port = new URL(baseURL!).port;
  expect(session?.name).toBe(
    port === "5173"
      ? "better-auth.session_token"
      : `immune-routes-${port}.session_token`,
  );
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Lax");
  await expect(
    page.getByText(/server checks quiz answers without saving them/),
  ).toBeVisible();
  const privacy = page.getByText("Account privacy and deletion");
  await privacy.click();
  await expect(page.getByText(/seven daily encrypted backups/)).toBeVisible();
  await expect(page.getByText(/Neon stores the data/)).toBeVisible();
  await privacy.click();
  await savePlace(page);
  const { sessionTag } = await readAccount(page);
  expect(sessionTag).toMatch(/^[\w-]{43}$/);
  for (const data of [
    { commentary: "false" },
    { commentary: false, place: "" },
  ]) {
    const invalid = await page.request.post(endpoint, {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Account-Session": sessionTag,
      },
      data,
    });
    expect(invalid.status()).toBe(400);
  }
  const saved = {
    user: { name: "Avery", email, commentary: true },
    place,
    sessionTag,
  };
  await expect(readAccount(page)).resolves.toMatchObject(saved);
  const foreign = await page.request.post(endpoint, {
    headers: { Origin: "https://unrelated.invalid" },
    data: { place: "step=2" },
  });
  expect(foreign.status()).toBe(403);
  await expect(readAccount(page)).resolves.toMatchObject(saved);
  const missingTag = await page.request.post(endpoint, {
    headers: { Origin: new URL(page.url()).origin },
    data: { place: "step=2" },
  });
  expect(missingTag.status()).toBe(412);
  const canonical = await page.request.post(endpoint, {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Account-Session": sessionTag,
    },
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
    passkeys: true,
  });

  // Progress has its own opt-in. Visits must never replace a manual bookmark.
  const sync = page.getByRole("button", { name: "Sync my progress" });
  await sync.click();
  const stop = page.getByRole("button", { name: "Stop and clear progress" });
  await expect(stop).toBeVisible();
  const progressURL = endpoint + "?progress";
  const progressHeaders = {
    Origin: new URL(page.url()).origin,
    "X-Account-Session": sessionTag,
  };
  const readProgress = async () => {
    const response = await page.request.get(progressURL, {
      headers: progressHeaders,
    });
    expect(response.status()).toBe(200);
    return response.json();
  };
  const { generation } = await readProgress();
  const visit = {
    generation,
    change: { topic: "c3b", journey: "complement", step: 4 },
  };
  const save = (data: object) =>
    page.request.post(progressURL, { headers: progressHeaders, data });
  expect((await page.request.get(progressURL)).status()).toBe(412);
  expect((await save({ ...visit, answer: 1 })).status()).toBe(400);
  expect(
    (await save({ generation, change: { topic: "unknown" } })).status(),
  ).toBe(400);
  expect((await save(visit)).status()).toBe(200);
  const responses = await Promise.all(
    ["bcell", "tcell"].map((topic) => save({ generation, change: { topic } })),
  );
  expect(responses.map((r) => r.status())).toEqual([200, 200]);
  await expect(readProgress()).resolves.toMatchObject({
    seen: { c3b: 1, bcell: 1, tcell: 1 },
    journeys: { complement: { step: 4, topic: "c3b", finished: false } },
  });
  await expect(readAccount(page)).resolves.toMatchObject(saved);
  await stop.click();
  await page.getByRole("button", { name: "Erase progress" }).click();
  await expect(sync).toBeVisible();
  expect(await readProgress()).toBeNull();
  expect((await save(visit)).status()).toBe(409);
  await sync.click();
  await expect(stop).toBeVisible();
  expect((await save(visit)).status()).toBe(409);
  await expect(readAccount(page)).resolves.toMatchObject(saved);

  if (!baseURL) throw new Error("Missing test origin");
  const otherSession = await browser.newContext({ baseURL, viewport });
  try {
    const other = await otherSession.newPage();
    await other.goto("/?journey=complement&step=7");
    await expect(readAccount(other)).resolves.toMatchObject({
      user: null,
      place: null,
    });
    const second = await createAccount(other, "Morgan");
    await savePlace(other);
    await expect(readAccount(other)).resolves.toMatchObject({
      user: { email: second.email },
      place: "journey=complement&step=7",
    });
    await other.goto("/");
    await other.getByRole("button", { name: "Account", exact: true }).click();
    await other.getByRole("button", { name: "Resume saved view" }).click();
    await expect(other).toHaveURL("/?journey=complement&step=7");
    await expect(readAccount(page)).resolves.toMatchObject(saved);
  } finally {
    await otherSession.close();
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
  const field = login.getByLabel("Password", { exact: true });
  const submit = login.getByRole("button", { name: "Sign in", exact: true });
  await field.fill(randomUUID());
  await submit.click();
  await expect(login.getByRole("alert")).toContainText("couldn’t sign you in");
  await expect(readAccount(page)).resolves.toMatchObject({
    user: null,
    place: null,
  });
  await field.fill(password);
  const signingIn = page.waitForResponse("**/api/auth/sign-in/email");
  await submit.click();
  const response = await signingIn;
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(
    await page.evaluate(() => document.cookie.includes("session_token=")),
  ).toBe(false);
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
  expect((await readAccount(page)).sessionTag).not.toBe(sessionTag);
});

test("the account switch and lesson bubble share one private preference across sessions", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/?step=3");
  const guest = page.getByRole("button", { name: "Cast commentary" });
  await guest.click();
  const credentials = await createAccount(page, "Robin");
  const setting = page.getByRole("switch", { name: "Cast commentary" });
  await expect(setting).toBeChecked();
  await setting.press("Space");
  await expect(setting).not.toBeChecked();
  await savePlace(page);
  await expect(readAccount(page)).resolves.toMatchObject({
    user: { commentary: false },
    place: "step=3",
  });

  if (!baseURL) throw new Error("Missing test origin");
  const device = await browser.newContext({ baseURL });
  try {
    const other = await device.newPage();
    await other.goto("/?journey=inflammation&step=3");
    const bubble = other.getByRole("button", { name: "Cast commentary" });
    const line = other.getByRole("figure", { name: "Fictional dialogue" });
    await expect(line).toBeVisible();
    await other.getByRole("button", { name: "Sign in", exact: true }).click();
    const login = other.getByRole("dialog");
    await login.getByLabel("Email", { exact: true }).fill(credentials.email);
    await login
      .getByLabel("Password", { exact: true })
      .fill(credentials.password);
    await login.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(login.getByRole("switch")).not.toBeChecked();
    await expect(login.locator("h2 .book-icon")).toHaveCount(0);
    await withAccountRefresh(other, () =>
      login.getByRole("button", { name: "Close" }).click(),
    );
    await expect(bubble).toHaveAttribute("aria-pressed", "false");
    await expect(line).toHaveCount(0);
    await other.getByRole("button", { name: "Library", exact: true }).click();
    await expect(other.getByRole("dialog").locator(".book-note")).toHaveCount(
      0,
    );
    await other.getByRole("button", { name: "Close", exact: true }).click();
    await withAccountRefresh(other, () => other.goto("/?step=5"));
    await expect(bubble).toHaveAttribute("aria-pressed", "false");
    await expect(line).toHaveCount(0);
    await withAccountRefresh(other, () =>
      other.goto("/?journey=inflammation&step=3"),
    );
    await expect(bubble).toHaveAttribute("aria-pressed", "false");

    await other.route(
      endpoint,
      (route) => route.fulfill({ status: 503, json: null }),
      { times: 1 },
    );
    await bubble.click();
    await expect(other.getByRole("alert")).toContainText(
      "Couldn’t save cast commentary",
    );
    await expect(bubble).toHaveAttribute("aria-pressed", "false");
    await bubble.click();
    await expect(bubble).toBeEnabled();
    await expect(line).toBeVisible();
    await expect(other).toHaveURL("/?journey=inflammation&step=3");
    await expect(readAccount(other)).resolves.toMatchObject({
      user: { commentary: true },
      place: "step=3",
    });
  } finally {
    await device.close();
  }
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Account", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("figure")).toContainText("Peptide");
  // The account has commentary on while this browser's guest setting is off.
  await page.goto("/missing");
  await expect(page.getByText("Ask Atlas what happened")).toBeVisible();
  await page.goto("/?step=3");
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(guest).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(guest).toHaveAttribute("aria-pressed", "false");
});

test("rechecking the session keeps a reply until a confirmed mute", async ({
  page,
}) => {
  let commentary = true;
  let unavailable = false;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(endpoint, async (route) => {
    if (route.request().method() === "POST") {
      await pending;
      return route.fulfill({ status: 503, json: null });
    }
    if (unavailable) return route.fulfill({ status: 503, json: null });
    return route.fulfill({
      json: {
        google: false,
        passwordLogin: true,
        emailService: false,
        user: { name: "Robin", email: "robin@example.org", commentary },
        sessionTag: "current",
        place: null,
      },
    });
  });
  const focus = () =>
    page.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
    });
  await withAccountRefresh(page, () => page.goto("/"));
  const bubble = page.getByRole("button", { name: "Cast commentary" });
  const reply = page.getByRole("button", { name: "Reply to Protein" });
  await reply.click();
  const chat = page.getByRole("dialog", { name: "Cast chat" });
  await chat.getByRole("button", { name: "Read the small print." }).click();
  await withAccountRefresh(page, focus);
  await expect(
    page.locator('button[aria-label="Cast commentary"]'),
  ).toBeEnabled();
  await expect(chat).toContainText("Nothing about leaving.");
  commentary = false;
  await withAccountRefresh(page, focus);
  await expect(chat).toHaveCount(0);
  await expect(bubble).toHaveAttribute("aria-pressed", "false");
  await bubble.click();
  await expect(bubble).toBeDisabled();
  await expect(reply).toHaveCount(0);
  release();
  await expect(page.getByRole("alert")).toContainText("Couldn’t save");
  await expect(bubble).toHaveAttribute("aria-pressed", "false");
  unavailable = true;
  await focus();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(bubble).toHaveAttribute("aria-pressed", "false");
  await bubble.click();
  await expect(page.getByRole("alert")).toContainText("only applies here");
  await expect(reply).toBeVisible();
  await expect(chat).toHaveCount(0);
});

test("signing out clears both tabs even if the account service fails", async ({
  page,
  context,
}) => {
  await page.goto("/?step=3");
  const { email } = await createAccount(page, "Cameron");
  await savePlace(page);
  const other = await context.newPage();
  await context.route("/api/auth/passkey/list-user-passkeys", (route) =>
    route.fulfill({
      json: [
        { id: "1", label: "Test device", createdAt: new Date().toISOString() },
      ],
    }),
  );
  await other.goto("/");
  await other.getByRole("button", { name: "Account", exact: true }).click();
  const dialogs = [page.getByRole("dialog"), other.getByRole("dialog")];
  for (const dialog of dialogs) {
    await dialog.getByRole("button", { name: "Manage passkeys" }).click();
    await expect(dialog.getByText("Test device")).toBeVisible();
    await expect(dialog.getByText(email)).toBeVisible();
    await expect(dialog.getByText("Resume saved view")).toBeVisible();
  }
  await context.route(endpoint, (route) =>
    route.fulfill({ status: 503, json: null }),
  );
  await page.getByRole("button", { name: "Sign out" }).click();
  for (const dialog of dialogs) {
    await expect(dialog.getByText(/Accounts are unavailable/)).toBeVisible();
    await expect(dialog.getByText("Cameron")).toHaveCount(0);
    await expect(dialog.getByText(email)).toHaveCount(0);
    await expect(dialog.getByText("Test device")).toHaveCount(0);
    await expect(dialog.getByText("Resume saved view")).toHaveCount(0);
  }
});

test("open dialogs cannot save after sign-out or an account switch", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await createAccount(page, "Riley");
  await savePlace(page);
  // Exercise server-side races even when the session notification was missed.
  await context.addInitScript(() => {
    Reflect.deleteProperty(window, "BroadcastChannel");
  });
  const second = await context.newPage();
  await second.goto("/?step=4&view=anatomy");
  await second.getByRole("button", { name: "Account", exact: true }).click();
  const account = second.getByRole("dialog", { name: "Your account" });
  await expect(account).toBeVisible();
  const third = await context.newPage();
  await third.goto("/?step=3");
  await third.getByRole("button", { name: "Account", exact: true }).click();
  const stale = third.getByRole("dialog", { name: "Your account" });
  await expect(stale.getByText("Riley")).toBeVisible();
  const fourth = await context.newPage();
  await fourth.goto("/?step=5");
  await fourth.getByRole("button", { name: "Account", exact: true }).click();
  const resume = fourth.getByRole("button", { name: "Resume saved view" });
  await expect(resume).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  const saving = second.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === endpoint,
  );
  await account.getByRole("button", { name: "Save my place" }).click();
  expect((await saving).status()).toBe(401);
  const login = second.getByRole("dialog", { name: "Sign in" });
  await expect(login.getByRole("alert")).toContainText("session changed");
  await login.getByRole("button", { name: "Close" }).click();
  await expect(
    second.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(second).toHaveURL("/?step=4&view=anatomy");

  const replacement = await createAccount(page, "Jordan");
  await savePlace(page);
  const switched = third.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === endpoint,
  );
  await stale.getByRole("button", { name: "Save my place" }).click();
  expect((await switched).status()).toBe(412);
  await expect(stale.getByRole("alert")).toContainText("session changed");
  await expect(stale.getByText("Jordan")).toBeVisible();
  await expect(readAccount(page)).resolves.toMatchObject({
    user: { email: replacement.email },
    place: "",
  });
  await expect(third).toHaveURL("/?step=3");

  await resume.click();
  await expect(fourth.getByRole("alert")).toContainText("session changed");
  await expect(fourth.getByText("Jordan")).toBeVisible();
  await expect(fourth).toHaveURL("/?step=5");

  // If the browser restores a frozen page, recheck even without a message.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await third.evaluate(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
  });
  await expect(third.getByRole("dialog", { name: "Sign in" })).toBeVisible();
  await expect(stale.getByText("Jordan")).toHaveCount(0);
});

test("an unavailable account service leaves the atlas usable", async ({
  page,
}) => {
  await page.route(endpoint, (route) =>
    route.fulfill({ status: 503, json: null }),
  );
  await page.goto("/?step=2");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("status")).toContainText(
    "Accounts are unavailable",
  );
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(
    page.getByRole("heading", { name: "Display a fragment" }),
  ).toBeVisible();
});

test("common passwords get actionable feedback before signup", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await dialog.getByLabel("Name", { exact: true }).fill("Sam");
  await dialog.getByLabel("Email", { exact: true }).fill("sam@example.org");
  const password = dialog.getByLabel("Password", { exact: true });
  await password.fill("PasswordPassword");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(dialog.getByRole("alert")).toContainText("too easy to guess");
  await expect(password).toHaveAttribute("aria-invalid", "true");
  await expect(password).toHaveAccessibleDescription(
    /too easy to guess.*15–128 characters/,
  );
  await password.fill("");
  await expect(password).not.toHaveAttribute("aria-invalid", "true");
  await expect(password).toHaveAccessibleDescription("Use 15–128 characters.");
  await expect(dialog.getByRole("alert")).toHaveCount(0);

  const email = dialog.getByLabel("Email", { exact: true });
  await email.fill("samuel.example@example.org");
  await password.fill("samuel.example123!");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(password).toHaveAttribute("aria-invalid", "true");
  await email.fill("other@example.org");
  await expect(password).not.toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});

test("signup instructions work for a new or existing address", async ({
  page,
}) => {
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: {
        user: null,
        place: null,
        google: true,
        passwordLogin: true,
        emailService: true,
      },
    }),
  );
  await page.route("/api/auth/sign-up/email", (route) =>
    route.fulfill({ json: { ok: true } }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create account" }).click();
  await dialog.getByLabel("Name", { exact: true }).fill("Sam");
  await dialog.getByLabel("Email", { exact: true }).fill("sam@example.org");
  await dialog.getByLabel("Password", { exact: true }).fill(randomUUID());
  await dialog.getByRole("button", { name: "Create account" }).click();
  await expect(dialog.getByRole("status")).toContainText(
    "If this is a new account",
  );
  await expect(dialog.getByRole("status")).toContainText(
    "original sign-in method",
  );
  await expect(dialog.getByLabel("Verification code")).toBeVisible();
  const confirm = dialog.getByLabel("Confirm your signup password");
  await expect(confirm).toHaveAttribute("autocomplete", "current-password");
  await expect(confirm).toHaveValue("");
  await dialog.getByLabel("Verification code").fill("123456");
  const password = randomUUID();
  await confirm.fill(password);
  await page.route("/api/auth/email-otp/verify-email", (route) =>
    route.fulfill({ json: { ok: true } }),
  );
  const submitted = page.waitForRequest("**/api/auth/email-otp/verify-email");
  await dialog.getByRole("button", { name: "Verify email" }).click();
  expect((await submitted).postDataJSON()).toEqual({
    email: "sam@example.org",
    otp: "123456",
    password,
  });
  await expect(dialog.getByRole("status")).toContainText("Email verified");
});

test("Google cancellation restores the atlas view without contacting Google", async ({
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
  const view = "/?step=3&scene=2&topic=bcr";
  await page.goto(view + "&answer=private#hidden");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in" });
  await expect(dialog.getByText("Account privacy and deletion")).toBeVisible();
  const google = dialog.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeVisible();
  await expect(dialog.getByLabel("Email", { exact: true })).toHaveCount(0);
  await expect(dialog.getByLabel("Password", { exact: true })).toHaveCount(0);
  await expect(dialog.getByText("Create account")).toHaveCount(0);
  await google.click();
  await expect
    .poll(() => {
      const target = new URL(page.url());
      return target.origin + target.pathname;
    })
    .toBe("https://accounts.google.com/o/oauth2/v2/auth");
  const params = new URL(page.url()).searchParams;
  expect(params.get("scope")?.split(" ").sort()).toEqual([
    "email",
    "openid",
    "profile",
  ]);
  expect(params.get("redirect_uri")).toBe(origin + "/api/auth/callback/google");
  expect(params.get("state")).toBeTruthy();
  expect(params.get("client_id")).toBeTruthy();
  expect(params.has("client_secret")).toBe(false);
  const callback = new URL("/api/auth/callback/google", origin);
  callback.searchParams.set("error", "access_denied");
  callback.searchParams.set("error_description", "provider details");
  callback.searchParams.set("state", params.get("state")!);
  await page.goto(callback.href);
  await expect(page).toHaveURL(view);
  await expect(dialog.getByRole("alert")).toContainText(
    "Google sign-in didn’t finish",
  );
  await expect(dialog.getByRole("alert")).toContainText(
    "original sign-in method",
  );
  await page.reload();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(view);
});

test("returning from Google refreshes other tabs once", async ({
  page,
  context,
}) => {
  let signedIn = false;
  await context.route(endpoint, (route) =>
    route.fulfill({
      json: {
        google: true,
        passwordLogin: false,
        emailService: false,
        user: signedIn
          ? { name: "Sam", email: "sam@example.org", commentary: true }
          : null,
        sessionTag: signedIn ? "new" : undefined,
        place: null,
      },
    }),
  );
  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(other.getByText("Continue with Google")).toBeVisible();
  const provider = "https://accounts.google.com/mock";
  await page.route("/api/auth/sign-in/social", (route) =>
    route.fulfill({ json: { url: provider } }),
  );
  await page.route(provider, (route) =>
    route.fulfill({ contentType: "text/plain", body: "Mock provider" }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("Continue with Google").click();
  await expect(page).toHaveURL(provider);
  signedIn = true;
  await page.goto("/");
  await expect(other.getByText("sam@example.org")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Account", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("immune-routes:google-pending"),
    ),
  ).toBeNull();
});

test("a session change cannot copy an open tab's topic into the next reader's history", async ({
  page,
  context,
}) => {
  const key = "immune-routes:guest-progress";
  const progress = {
    generation: "account",
    baseline: 1,
    seen: {},
    journeys: {},
  };
  const writes: string[] = [];
  let signedIn = true;
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: {
        google: true,
        passwordLogin: false,
        emailService: false,
        place: null,
        user: signedIn
          ? { name: "Sam", email: "sam@example.org", commentary: true }
          : null,
        sessionTag: signedIn ? "test-session" : undefined,
      },
    }),
  );
  await page.route("**/api/account?progress", (route) => {
    if (route.request().method() === "POST")
      writes.push(route.request().postDataJSON().change.topic);
    return route.fulfill({ json: progress });
  });
  await page.addInitScript(
    ({ key, progress }) =>
      localStorage.setItem(
        key,
        JSON.stringify({ ...progress, generation: "guest" }),
      ),
    { key, progress },
  );
  await page.goto("/?topic=scid");
  await expect.poll(() => writes).toEqual(["scid"]);
  const other = await context.newPage();
  await other.goto("/terms");
  async function notify() {
    await other.evaluate(() => {
      const channel = new BroadcastChannel("immune-routes:account");
      channel.postMessage(null);
      channel.close();
    });
  }
  signedIn = false;
  await notify();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Unvisited" })).toBeVisible();
  await dialog.getByRole("button", { name: /^Macrophage / }).click();
  const guestVisits = () =>
    page.evaluate(
      (k) => Object.keys(JSON.parse(localStorage.getItem(k)!).seen),
      key,
    );
  await expect.poll(guestVisits).toEqual(["macrophage"]);
  signedIn = true;
  await notify();
  await expect(
    page.getByRole("button", { name: "Account", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Unvisited" })).toBeVisible();
  await dialog
    .getByRole("button", { name: /^Neutrophil / })
    .first()
    .click();
  await expect.poll(() => writes).toEqual(["scid", "neutrophil"]);
});

test("an explicit step survives a slow opt-in read for the same account", async ({
  page,
}) => {
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: {
        google: false,
        passwordLogin: true,
        emailService: false,
        place: null,
        user: { name: "Sam", email: "sam@example.org", commentary: true },
        sessionTag: "test-session",
      },
    }),
  );
  const read = page.waitForRequest("**/api/account?progress");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const steps: number[] = [];
  await page.route("**/api/account?progress", async (route) => {
    if (route.request().method() === "GET") {
      await gate;
    } else {
      const change = route.request().postDataJSON().change;
      if (change.step) steps.push(change.step);
    }
    await route.fulfill({
      json: { generation: "account", baseline: 1, seen: {}, journeys: {} },
    });
  });
  await page.goto("/?journey=complement&step=3");
  await read;
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page).toHaveURL("/?journey=complement&step=4");
  release();
  await expect.poll(() => steps).toEqual([4]);
});
