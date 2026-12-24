import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import test from "node:test";

import { createServices } from "../app/auth.server.ts";

await test("verification and recovery codes are single use, and resetting revokes old sessions", async (t) => {
  assert.equal(
    process.env.APP_ENV,
    "local",
    "Use the isolated Compose database",
  );
  const email = `atlas-${randomUUID()}@example.org`;
  const password = randomUUID();
  const newPassword = randomUUID();

  // Never forward requests. Retain only the latest code in case a sign-in
  // attempt triggers a second verification message.
  const originalFetch = globalThis.fetch;
  let unexpectedRequest = false;
  let code: string | undefined;
  t.after(() => {
    globalThis.fetch = originalFetch;
    assert.ok(!unexpectedRequest, "Unexpected outbound request");
  });
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    if (
      request.url !== "https://api.resend.com/emails" ||
      request.method !== "POST"
    ) {
      unexpectedRequest = true;
      throw new Error("Blocked outbound request");
    }
    const message = (await request.json()) as {
      to: string | string[];
      text: string;
    };
    const recipients = Array.isArray(message.to) ? message.to : [message.to];
    assert.ok(recipients.length === 1 && recipients[0] === email);
    code = message.text.match(/\b\d{6}\b/)?.[0];
    return Response.json({ id: randomUUID() });
  };
  function takeCode() {
    const otp = code;
    code = undefined;
    assert.ok(otp, "Expected a six-digit code in the email");
    return otp;
  }

  const { auth, pool, baseURL } = createServices({
    secret: process.env.BETTER_AUTH_SECRET!,
    resendKey: "fake",
    from: "noreply@example.org",
  });
  t.after(() => pool.end());
  const permissions = await pool.query(`SELECT current_user AS role,
    has_schema_privilege('public','CREATE') AS "canCreate", rolsuper
    FROM pg_roles WHERE rolname=current_user`);
  assert.deepEqual(permissions.rows, [
    { role: "immune_graph_app", canCreate: false, rolsuper: false },
  ]);

  // Use two simulated clients so the password recovery flow has a separate
  // rate-limit bucket from initial sign-in and the browser tests.
  const client = randomInt(1, 255);
  const signupIP = `192.0.2.${client}`;
  const recoveryIP = `198.51.100.${client}`;
  async function post(
    path: string,
    data: object,
    status: number,
    ip = signupIP,
  ) {
    const response = await auth.handler(
      new Request(`${baseURL}/api/auth/${path}`, {
        method: "POST",
        headers: {
          Origin: baseURL,
          "Content-Type": "application/json",
          "X-Forwarded-For": ip,
        },
        body: JSON.stringify({ email, ...data }),
      }),
    );
    assert.equal(response.status, status, `Unexpected status for ${path}`);
    return response.headers
      .getSetCookie()
      .map((line: string) => line.split(";")[0])
      .join("; ");
  }
  async function signedIn(cookie: string) {
    const response = await auth.handler(
      new Request(`${baseURL}/api/auth/get-session`, {
        headers: {
          Cookie: cookie,
          Origin: baseURL,
          "X-Forwarded-For": signupIP,
        },
      }),
    );
    assert.equal(response.status, 200);
    const session = (await response.json()) as {
      user: { email: string };
    } | null;
    return session?.user.email === email;
  }

  const signup = await post(
    "sign-up/email",
    { name: "Atlas Test", password },
    200,
  );
  assert.ok(!signup.includes("session_token="));
  assert.ok(code, "Sign-up should send a verification email");
  await post("sign-in/email", { password }, 403);
  const verify = { otp: takeCode() };
  const stored = await pool.query(
    "SELECT value FROM verification WHERE identifier LIKE $1",
    ["%" + email + "%"],
  );
  assert.ok(stored.rowCount, "Expected a stored verifier");
  assert.ok(
    stored.rows.every(
      ({ value }) =>
        !value.startsWith(verify.otp + ":") && value !== verify.otp,
    ),
    "Raw OTP stored",
  );
  const verified = await post("email-otp/verify-email", verify, 200);
  assert.ok(!verified.includes("session_token="));
  await post("email-otp/verify-email", verify, 400);
  const session = await post("sign-in/email", { password }, 200);
  assert.ok(await signedIn(session));

  await post("email-otp/request-password-reset", {}, 200, recoveryIP);
  const reset = { otp: takeCode(), password: newPassword };
  await post("email-otp/reset-password", reset, 200, recoveryIP);
  await post("email-otp/reset-password", reset, 400, recoveryIP);
  assert.ok(!(await signedIn(session)), "Old session survived password reset");
  await post("sign-in/email", { password }, 401, recoveryIP);
  const replacement = await post(
    "sign-in/email",
    { password: newPassword },
    200,
    recoveryIP,
  );
  assert.ok(await signedIn(replacement));
});
