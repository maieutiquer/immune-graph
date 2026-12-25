import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

test.skip(process.env.TEST_DATABASE !== "1", "Requires isolated PostgreSQL");
test.use({ trace: "off", screenshot: "off", video: "off" });
test.describe.configure({ retries: 0 });

test("passkey ceremonies reject cross-site options and extra registration fields", async ({
  request,
  baseURL,
}) => {
  const options = await request.get(
    "/api/auth/passkey/generate-authenticate-options",
    {
      headers: { "Sec-Fetch-Site": "cross-site" },
    },
  );
  expect(options.status()).toBe(403);
  expect(options.headers()["set-cookie"]).toBeUndefined();
  const registration = await request.post(
    "/api/auth/passkey/verify-registration",
    {
      headers: { Origin: new URL(baseURL!).origin },
      data: { response: {}, createSession: true },
    },
  );
  expect(registration.status()).toBe(400);
});

test("enroll, sign in and revoke a discoverable passkey with a virtual authenticator", async ({
  page,
  context,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  const anonymous = await page.request.get(
    "/api/auth/passkey/generate-register-options",
    {
      headers: { "Sec-Fetch-Site": "same-origin" },
    },
  );
  expect(anonymous.status()).toBe(401);
  const email = `passkey-${randomUUID()}@example.org`;
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { Origin: origin },
    data: { name: "Sam", email, password: randomUUID() },
  });
  expect(signup.status()).toBe(200);
  await page.goto("/?step=2");
  await page.getByRole("button", { name: "Account", exact: true }).click();
  const account = page.getByRole("dialog", { name: "Your account" });
  const manage = account.getByRole("button", { name: "Manage passkeys" });
  await manage.click();
  // Cancel the first browser prompt, then retry with the real virtual device.
  await page.evaluate(() => {
    Object.defineProperty(navigator.credentials, "create", {
      configurable: true,
      value: async () => {
        Reflect.deleteProperty(navigator.credentials, "create");
        throw new DOMException("Cancelled", "NotAllowedError");
      },
    });
  });
  const add = account.getByRole("button", { name: "Add a passkey" });
  await add.click();
  await expect(account.getByRole("alert")).toContainText(
    "Couldn’t add a passkey",
  );
  await expect(account.getByText(/Passkey added/)).toHaveCount(0);
  const registration = page.waitForResponse(
    "**/api/auth/passkey/generate-register-options",
  );
  await add.click();
  const options = await registration;
  expect(options.status()).toBe(200);
  expect(options.headers()["cache-control"]).toContain("no-store");
  const { rp, authenticatorSelection } = await options.json();
  expect(rp.id).toBe("localhost");
  expect(authenticatorSelection.userVerification).toBe("required");
  expect(authenticatorSelection.residentKey).toBe("required");
  await expect(account.getByRole("status")).toContainText("Passkey added");
  const { sessionTag } = await (await page.request.get("/api/account")).json();
  const keys = await page.request.get("/api/auth/passkey/list-user-passkeys", {
    headers: {
      "Sec-Fetch-Site": "same-origin",
      "X-Account-Session": sessionTag,
    },
  });
  expect(keys.status()).toBe(200);
  const [key] = await keys.json();
  expect(Object.keys(key).sort()).toEqual(["createdAt", "id", "label"]);
  const signOut = account.getByRole("button", { name: "Sign out" });
  await signOut.click();
  const open = page.getByRole("button", { name: "Sign in", exact: true });
  const login = page.getByRole("button", { name: "Sign in with a passkey" });
  await open.click();
  const authentication = page.waitForResponse(
    "**/api/auth/passkey/verify-authentication",
  );
  await login.click();
  const verification = await authentication;
  expect(verification.status()).toBe(200);
  expect(Object.keys(await verification.json())).toEqual(["ok"]);
  await expect(account.getByText(email, { exact: true })).toBeVisible();
  // Even a new session for the same user must reject stale dialog actions.
  const headers = {
    Origin: origin,
    "Sec-Fetch-Site": "same-origin",
    "X-Account-Session": sessionTag,
  };
  for (const path of ["list-user-passkeys", "generate-register-options"]) {
    const stale = await page.request.get("/api/auth/passkey/" + path, {
      headers,
    });
    expect(stale.status()).toBe(412);
    expect(stale.headers()["set-cookie"]).toBeUndefined();
  }
  for (const [path, data] of [
    ["passkey/verify-registration", { response: {} }],
    ["passkey/delete-passkey", { id: key.id }],
    ["sign-out", {}],
  ] as const) {
    const stale = await page.request.post("/api/auth/" + path, {
      headers,
      data,
    });
    expect(stale.status()).toBe(412);
    expect(stale.headers()["set-cookie"]).toBeUndefined();
  }
  await manage.click();
  const remove = account.getByRole("button", { name: "Remove", exact: true });
  await remove.click();
  await account.getByRole("button", { name: "Confirm removal" }).click();
  await expect(account.getByRole("status")).toContainText("Passkey removed");
  await expect(remove).toHaveCount(0);
  await signOut.click();
  await open.click();
  // The virtual credential still exists, but it no longer authenticates.
  await login.click();
  await expect(page.getByRole("alert")).toContainText(
    "Passkey sign-in didn’t finish",
  );
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await expect(page).toHaveURL("/?step=2");
});
