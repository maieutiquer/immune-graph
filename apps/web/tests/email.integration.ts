import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import test from "node:test";

import { createAuthGuard } from "../app/auth-guard.server.ts";
import { createServices } from "../app/auth.server.ts";
import { action } from "../app/routes/auth.ts";

await test("verification and recovery codes are single use, and resetting revokes old sessions", async (t) => {
  assert.equal(
    process.env.APP_ENV,
    "local",
    "Use the isolated Compose database",
  );
  let email = `atlas-${randomUUID()}@example.org`;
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
    await new Promise((resolve) => setTimeout(resolve, 150));
    return Response.json({ id: randomUUID() });
  };
  function takeCode() {
    const otp = code;
    code = undefined;
    assert.ok(otp, "Expected a six-digit code in the email");
    return otp;
  }

  const services = createServices({
    resendKey: "fake",
    from: "noreply@example.org",
  });
  const { pool, baseURL } = services;
  t.after(() => pool.end());
  const permissions = await pool.query(`SELECT current_user AS role,
    has_schema_privilege('public','CREATE') AS "canCreate", rolsuper
    FROM pg_roles WHERE rolname=current_user`);
  assert.deepEqual(permissions.rows, [
    { role: "immune_routes_app", canCreate: false, rolsuper: false },
  ]);

  // Simulate separate signup and recovery clients.
  const client = randomInt(1, 255);
  const signupIP = `192.0.2.${client}`;
  const recoveryIP = `198.51.100.${client}`;
  async function post(
    path: string,
    data: object,
    status: number,
    ip = signupIP,
  ) {
    const request = new Request(`${baseURL}/api/auth/${path}`, {
      method: "POST",
      headers: {
        Origin: baseURL,
        "Content-Type": "application/json",
        "X-Forwarded-For": ip,
      },
      body: JSON.stringify({ email, ...data }),
    });
    const start = performance.now();
    const response = await action(
      { request, params: { "*": path } } as Parameters<typeof action>[0],
      () => services,
    );
    assert.equal(response.status, status, `Unexpected status for ${path}`);
    if (
      status === 200 &&
      [
        "sign-up/email",
        "email-otp/send-verification-otp",
        "email-otp/request-password-reset",
      ].includes(path)
    )
      assert.ok(
        performance.now() - start >= 3950,
        "missing mail response floor",
      );
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.has("strict-transport-security"), false);
    assert.deepEqual(
      await response.json(),
      status === 200 ? { ok: true } : null,
    );
    return response.headers
      .getSetCookie()
      .map((line: string) => line.split(";")[0])
      .join("; ");
  }
  async function signedIn(cookie: string) {
    const session = await services.accountSession(
      new Request(`${baseURL}/api/account`, {
        headers: {
          Cookie: cookie,
          Origin: baseURL,
          "X-Forwarded-For": signupIP,
        },
      }),
      false,
    );
    assert.ok(!(session instanceof Response));
    return session?.user.email === email;
  }

  await post(
    "sign-up/email",
    {
      name: "Atlas Test",
      password: "immune-routes" + randomInt(10000, 100000),
    },
    422,
  );
  assert.equal(code, undefined);
  const signup = await post(
    "sign-up/email",
    { name: "Atlas Test", password },
    200,
  );
  assert.ok(!signup.includes("session_token="));
  // A mailbox code alone cannot activate a password chosen by someone else.
  const first = takeCode();
  await post("email-otp/verify-email", { otp: first }, 400);
  await post(
    "email-otp/verify-email",
    { otp: first, password: randomUUID() },
    400,
  );
  await post("email-otp/verify-email", { otp: first, password }, 400);
  await post("sign-in/email", { password }, 403);
  await post("email-otp/send-verification-otp", { type: "sign-in" }, 400);
  assert.equal(code, undefined);
  await post(
    "email-otp/send-verification-otp",
    { type: "email-verification" },
    200,
  );
  const verify = { otp: takeCode(), password };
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
  await post("email-otp/verify-email", { otp: 123456, password }, 400);
  const verified = await post("email-otp/verify-email", verify, 200);
  assert.ok(!verified.includes("session_token="));
  await post("email-otp/verify-email", verify, 400);
  const session = await post("sign-in/email", { password }, 200);
  assert.ok(await signedIn(session));

  await post("email-otp/request-password-reset", {}, 200, recoveryIP);
  const reset = { otp: takeCode(), password: newPassword };
  await post(
    "email-otp/reset-password",
    { ...reset, otp: "12345" },
    400,
    recoveryIP,
  );
  await post(
    "email-otp/reset-password",
    { ...reset, password: "passwordpassword" },
    422,
    recoveryIP,
  );
  await post("email-otp/reset-password", reset, 200, recoveryIP);
  const replayStart = performance.now();
  await post("email-otp/reset-password", reset, 400, recoveryIP);
  assert.ok(
    performance.now() - replayStart >= 950,
    "missing reset response floor",
  );
  assert.ok(!(await signedIn(session)), "Old session survived password reset");
  await post("sign-in/email", { password }, 401, recoveryIP);
  const replacement = await post(
    "sign-in/email",
    { password: newPassword },
    200,
    recoveryIP,
  );
  assert.ok(await signedIn(replacement));
  const tracked = await pool.query(
    "SELECT 1 FROM session WHERE COALESCE(\"ipAddress\", '') <> ''",
  );
  assert.equal(tracked.rowCount, 0);

  await t.test(
    "exhausted reset codes stay invalid without a distinct status",
    async (t) => {
      t.mock.method(
        services,
        "guard",
        createAuthGuard(services.db, randomUUID(), "local", true).guard,
      );
      await post("email-otp/request-password-reset", {}, 200);
      const otp = takeCode();
      const wrong = otp === "000000" ? "000001" : "000000";
      for (let attempt = 0; attempt < 3; attempt++)
        await post("email-otp/reset-password", { otp: wrong, password }, 400);
      await post("email-otp/reset-password", { otp, password }, 400);
      assert.ok(await signedIn(replacement));
    },
  );

  await t.test(
    "mailbox recovery replaces an unverified signup credential",
    async (t) => {
      email = randomUUID() + "@example.org";
      // Use independent quota buckets for this second browser scenario.
      t.mock.method(
        services,
        "guard",
        createAuthGuard(services.db, randomUUID(), "staging", true).guard,
      );
      await post("sign-up/email", { name: "Sam", password }, 200);
      takeCode();
      await post(
        "sign-up/email",
        { name: "Alex", password: newPassword },
        200,
        recoveryIP,
      );
      assert.equal(code, undefined);
      await post("email-otp/request-password-reset", {}, 200, recoveryIP);
      await post(
        "email-otp/reset-password",
        { otp: takeCode(), password: newPassword },
        200,
        recoveryIP,
      );
      await post("sign-in/email", { password }, 401);
      assert.ok(
        await signedIn(
          await post(
            "sign-in/email",
            { password: newPassword },
            200,
            recoveryIP,
          ),
        ),
      );
    },
  );

  await t.test(
    "a failed signup email and a duplicate signup look the same",
    async (t) => {
      const data = {
        email: randomUUID() + "@example.org",
        name: "Sam",
        password,
      };
      const incidents = t.mock.method(console, "error", () => {});
      const send = t.mock.method(
        globalThis,
        "fetch",
        async () => new Response("private provider error", { status: 503 }),
      );
      // Both calls must return only { ok: true }, with no session cookie.
      for (let i = 0; i < 2; i++)
        assert.equal(await post("sign-up/email", data, 200), "");
      assert.equal(send.mock.callCount(), 1);
      assert.equal(incidents.mock.callCount(), 1);
      assert.equal(
        JSON.parse(incidents.mock.calls[0]?.arguments[0]).event,
        "email_delivery_error",
      );
    },
  );
});

await test("password recovery keeps Google-only accounts on their original sign-in method", async (t) => {
  assert.equal(process.env.TEST_DATABASE, "1");
  const services = createServices({
    resendKey: "fake",
    from: "noreply@example.org",
  });
  const { pool, db, baseURL } = services;
  t.after(() => pool.end());
  services.guard = createAuthGuard(db, randomUUID(), "local", true).guard;
  const id = randomUUID();
  const social = id + "@example.org";
  await pool.query(
    `INSERT INTO "user" (id,name,email,"emailVerified") VALUES ($1,'Test',$2,true)`,
    [id, social],
  );
  await pool.query(
    `INSERT INTO account (id,"accountId","providerId","userId","updatedAt") VALUES ($1,$1,'google',$1,now())`,
    [id],
  );
  const handler = t.mock.method(services.auth, "handler", async () =>
    Response.json({}),
  );
  const post = async (path: string, payload: object) => {
    const request = new Request(baseURL + "/api/auth/" + path, {
      method: "POST",
      headers: { Origin: baseURL, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return action(
      { request, params: { "*": path } } as Parameters<typeof action>[0],
      () => services,
    );
  };
  await Promise.all(
    [social, randomUUID() + "@example.org"].map(async (email) => {
      const start = performance.now();
      const response = await post("email-otp/request-password-reset", {
        email,
      });
      assert.ok(
        performance.now() - start >= 3950,
        "missing mail response floor",
      );
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ok: true });
    }),
  );
  const resetStart = performance.now();
  const reset = await post("email-otp/reset-password", {
    email: social,
    otp: "123456",
    password: randomUUID(),
  });
  assert.equal(reset.status, 400);
  assert.ok(
    performance.now() - resetStart >= 950,
    "missing reset response floor",
  );
  assert.equal(
    handler.mock.callCount(),
    0,
    "ineligible requests must not reach the password writer",
  );
  assert.equal(await services.hasCredential(social), false);
});

await test("auth throttles use shared atomic, private counters across instances", async (t) => {
  assert.equal(process.env.APP_ENV, "local");
  const { db, pool, baseURL } = createServices();
  t.after(() => pool.end());
  const secret = randomUUID();
  const create = () => createAuthGuard(db, secret, "staging", true);
  const guards = [create(), create()] as const;
  let now = Date.UTC(2026, 0, 1, 12);
  t.mock.method(Date, "now", () => now);
  const warnings = t.mock.method(console, "warn", () => {});
  const incidents = t.mock.method(console, "error", () => {});
  const attempt = (
    n: number,
    address: string,
    path = "email-otp/request-password-reset",
    ip = n,
  ) =>
    (n % 2 ? guards[1] : guards[0]).guard(
      new Request(baseURL, {
        headers: { "x-forwarded-for": `192.0.2.${n}, 198.51.100.${ip}` },
      }),
      path,
      { email: address },
    );
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, n) =>
      attempt(n, "a.tlas+" + n + "@Gmail.com"),
    ),
  );
  assert.equal(results.filter((r) => !r).length, 3);
  const denied = await attempt(10, "atlas@googlemail.com", "sign-up/email");
  assert.equal(denied?.status, 429);
  assert.ok(Number(denied?.headers.get("retry-after")) > 0);
  now += 15 * 60_000;
  assert.equal(await attempt(10, "atlas@gmail.com"), undefined);
  for (let n = 1; n <= 6; n++) {
    const result = await attempt(
      n,
      `recipient${n}@example.org`,
      "email-otp/send-verification-otp",
      42,
    );
    assert.equal(result?.status, n === 6 ? 429 : undefined);
  }
  // The above requests did not actually send mail. The complete staging
  // allowance must still be available, including under concurrent delivery.
  const deliveries = await Promise.all(
    Array.from({ length: 24 }, (_, n) =>
      (n % 2 ? guards[1] : guards[0]).reserveDelivery("forget-password"),
    ),
  );
  assert.equal(deliveries.filter((r) => !r).length, 20);
  assert.equal((await attempt(11, "other@example.org"))?.status, 429);
  assert.equal(
    await attempt(11, "other@example.org", "sign-in/email"),
    undefined,
  );
  now += 86_400_000;
  assert.equal(await attempt(11, "other@example.org"), undefined);
  const stored = await pool.query('SELECT key FROM "rateLimit"');
  assert.ok(stored.rows.length);
  for (const row of stored.rows) assert.match(row.key, /^[a-f0-9]{64}$/);
  const events = warnings.mock.calls.map(({ arguments: [message] }) =>
    JSON.parse(message),
  );
  assert.ok(incidents.mock.callCount() > 0);
  for (const call of incidents.mock.calls) {
    const event = JSON.parse(call.arguments[0]);
    assert.equal(event.event, "auth_budget_exhausted");
    assert.equal(event.severity, "ERROR");
    assert.deepEqual(Object.keys(event).sort(), [
      "@type",
      "event",
      "message",
      "severity",
    ]);
  }
  for (const scope of ["ip", "destination", "global"])
    assert.ok(events.some((e) => e.scope === scope));
  for (const event of ["auth_mail_reserve", "auth_mail_exhausted"]) {
    assert.deepEqual(
      events.filter((e) => e.event === event),
      [{ severity: "WARNING", event }],
    );
  }
  for (const event of events.filter(
    (e) => !["auth_mail_reserve", "auth_mail_exhausted"].includes(e.event),
  ))
    assert.deepEqual(event, {
      severity: "WARNING",
      event: "auth_rate_limited",
      scope: event.scope,
    });
});

await test("new OAuth and passkey challenges share a budget without blocking completion", async (t) => {
  assert.equal(process.env.APP_ENV, "local");
  const { db, pool, baseURL } = createServices();
  t.after(() => pool.end());
  const { guard } = createAuthGuard(db, randomUUID(), "staging", false);
  let now = Date.UTC(2026, 0, 3, 12);
  t.mock.method(Date, "now", () => now);
  const warnings = t.mock.method(console, "warn", () => {});
  const incidents = t.mock.method(console, "error", () => {});
  const attempt = (path: string, ip: number) =>
    guard(
      new Request(baseURL, {
        headers: { "x-forwarded-for": "192.0.2." + ip },
      }),
      path,
    );
  const paths = [
    "sign-in/social",
    "passkey/generate-authenticate-options",
    "passkey/generate-register-options",
  ] as const;
  for (let i = 0; i < 120; i++)
    assert.equal(await attempt(paths[i % 3] ?? paths[0], i), undefined);
  assert.equal((await attempt(paths[0], 120))?.status, 429);
  const queries = t.mock.method(pool, "query");
  for (let i = 121; i < 130; i++)
    assert.equal((await attempt(paths[i % 3] ?? paths[0], i))?.status, 429);
  assert.equal(
    queries.mock.callCount(),
    0,
    "global denials must skip DB access",
  );
  queries.mock.restore();
  assert.equal(warnings.mock.callCount(), 1);
  assert.equal(await attempt("callback/google", 120), undefined);
  assert.equal(await attempt("passkey/verify-authentication", 121), undefined);
  assert.equal(await attempt("sign-out", 121), undefined);
  // A different scope may log once during the same minute, regardless of key count.
  for (const ip of [140, 141]) {
    for (let i = 0; i < 30; i++)
      assert.equal(await attempt("sign-out", ip), undefined);
    assert.equal((await attempt("sign-out", ip))?.status, 429);
  }
  assert.equal(warnings.mock.callCount(), 2);
  now += 60_000;
  assert.equal(await attempt(paths[0], 140), undefined);
  for (let i = 0; i < 31; i++) await attempt("sign-out", 140);
  assert.equal(warnings.mock.callCount(), 3);
  assert.equal(incidents.mock.callCount(), 1);
});

await test("Google identity works without retaining OAuth tokens", async (t) => {
  assert.equal(process.env.APP_ENV, "local");
  assert.equal(process.env.TEST_DATABASE, "1");
  const { auth, pool } = createServices();
  t.after(() => pool.end());
  const { internalAdapter } = await auth.$context;
  const tokens = () => ({
    accessToken: randomUUID(),
    refreshToken: randomUUID(),
    idToken: randomUUID(),
    accessTokenExpiresAt: new Date(),
    refreshTokenExpiresAt: new Date(),
  });
  const accountId = randomUUID();
  const { user, account } = await internalAdapter.createOAuthUser(
    { name: "Test", email: randomUUID() + "@example.org", emailVerified: true },
    { providerId: "google", accountId, ...tokens() },
  );
  const check = async () => {
    const row = await pool.query(
      `SELECT "userId" FROM account WHERE "providerId"='google' AND "accountId"=$1
      AND "accessToken" IS NULL AND "refreshToken" IS NULL AND "idToken" IS NULL
      AND "accessTokenExpiresAt" IS NULL AND "refreshTokenExpiresAt" IS NULL`,
      [accountId],
    );
    assert.deepEqual(row.rows, [{ userId: user.id }]);
  };
  await check();
  await internalAdapter.updateAccount(account.id, {
    providerId: "google",
    ...tokens(),
  });
  await check();
  await internalAdapter.createSession(user.id);
  await pool.query(
    `INSERT INTO passkey (id,"userId","publicKey","credentialID",counter,"deviceType","backedUp")
     VALUES ($1,$2,'test',$3,0,'singleDevice',false)`,
    [randomUUID(), user.id, randomUUID()],
  );
  await pool.query('DELETE FROM "user" WHERE id=$1', [user.id]);
  for (const table of ["session", "account", "passkey"]) {
    const rows = await pool.query(
      `SELECT 1 FROM "${table}" WHERE "userId"=$1`,
      [user.id],
    );
    assert.equal(rows.rowCount, 0);
  }
});

await test("one network cannot exhaust daily mail and verification leaves room for resets", async (t) => {
  assert.equal(process.env.APP_ENV, "local");
  const { db, pool, baseURL } = createServices();
  t.after(() => pool.end());
  const secret = randomUUID();
  const first = createAuthGuard(db, secret, "production", true);
  const second = createAuthGuard(db, secret, "production", true);
  let now = Date.UTC(2026, 0, 5);
  t.mock.method(Date, "now", () => now);
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "warn", () => {});
  let n = 0;
  const send = (ip: number, path = "sign-up/email", recipient?: string) => {
    n++;
    return (n % 2 ? first : second).guard(
      new Request(baseURL, { headers: { "x-forwarded-for": "192.0.2." + ip } }),
      path,
      { email: recipient ?? "user" + n + "@example.org" },
    );
  };
  async function checkBlockedNetwork() {
    const recipient = randomUUID() + "@example.org";
    for (let i = 0; i < 3; i++)
      assert.equal((await send(1, "sign-up/email", recipient))?.status, 429);
    assert.equal(
      await send(2, "email-otp/request-password-reset", recipient),
      undefined,
    );
  }
  for (let hour = 0; hour < 2; hour++) {
    for (let i = 0; i < 10; i++) {
      now += 60_000;
      assert.equal(await send(1), undefined);
    }
    now += 60_000;
    assert.equal(
      (await send(1, "email-otp/request-password-reset"))?.status,
      429,
    );
    await checkBlockedNetwork();
    now += 3600_000;
  }
  assert.equal((await send(1))?.status, 429);
  await checkBlockedNetwork();
  assert.equal(await send(2), undefined);
  const verify = await Promise.all(
    Array.from({ length: 70 }, (_, i) =>
      (i % 2 ? first : second).reserveDelivery("email-verification"),
    ),
  );
  assert.equal(verify.filter((r) => !r).length, 60);
  assert.equal((await send(2))?.status, 429);
  assert.equal(await send(2, "email-otp/request-password-reset"), undefined);
  const resets = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      (i % 2 ? first : second).reserveDelivery("forget-password"),
    ),
  );
  assert.equal(resets.filter((r) => !r).length, 15);
  now += 86_400_000;
  assert.equal(await send(1), undefined);
});

await test("opportunistic cleanup removes expired sessions and counters only", async (t) => {
  assert.equal(process.env.TEST_DATABASE, "1");
  const { db, pool, baseURL } = createServices();
  const id = randomUUID();
  t.after(async () => {
    try {
      await pool.query('DELETE FROM "rateLimit" WHERE id LIKE $1', [id + "%"]);
      await pool.query('DELETE FROM "user" WHERE id=$1', [id]);
    } finally {
      await pool.end();
    }
  });
  await pool.query(
    `INSERT INTO "user" (id,name,email,"emailVerified") VALUES ($1,'Test',$2,true)`,
    [id, id + "@example.org"],
  );
  await pool.query(
    `INSERT INTO session (id,"userId",token,"updatedAt","expiresAt")
    VALUES ($1,$1,$1,now(),now()-interval '1 minute'), ($2,$1,$2,now(),now()+interval '1 day')`,
    [id, id + "-live"],
  );
  await pool.query(
    `INSERT INTO "rateLimit" (id,key,count,"lastRequest") VALUES ($1,$1,1,1),($2,$2,1,$3)`,
    [id, id + "-live", Date.now()],
  );
  await pool.query(
    `INSERT INTO session (id,"userId",token,"updatedAt","expiresAt")
    SELECT $1 || n, $1, $1 || n, now(), now()-interval '10 seconds'
    FROM generate_series(1,500) n`,
    [id],
  );
  const { guard } = createAuthGuard(db, randomUUID(), "local", false);
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const cleanup = t.mock.method(db, "execute");
  const attempt = () => guard(new Request(baseURL), "sign-out");
  await Promise.all([attempt(), attempt()]);
  assert.equal(cleanup.mock.callCount(), 1);
  const remaining = await pool.query(
    'SELECT id FROM session WHERE "userId"=$1 AND "expiresAt" < now()',
    [id],
  );
  assert.equal(
    remaining.rowCount,
    1,
    "one request removes at most 500 expired sessions",
  );
  for (const table of ['"rateLimit"', "session"]) {
    const rows = await pool.query(
      `SELECT id FROM ${table} WHERE id IN ($1,$2)`,
      [id, id + "-live"],
    );
    assert.deepEqual(rows.rows, [{ id: id + "-live" }]);
  }
  await pool.query(
    `INSERT INTO "rateLimit" (id,key,count,"lastRequest")
    SELECT $1::text || n, $1::text || n, 1, 0 FROM generate_series(1,1001) n`,
    [id],
  );
  now += 4_999;
  await attempt();
  assert.equal(cleanup.mock.callCount(), 1);
  now++;
  await attempt();
  assert.equal(
    cleanup.mock.callCount(),
    2,
    "full session batch schedules cleanup",
  );
  const counters = await pool.query(
    'SELECT id FROM "rateLimit" WHERE id LIKE $1 AND "lastRequest"=0',
    [id + "%"],
  );
  assert.equal(
    counters.rowCount,
    1,
    "one request removes at most 1,000 counters",
  );
  now += 5_000;
  await attempt();
  assert.equal(
    cleanup.mock.callCount(),
    3,
    "full counter batch schedules cleanup",
  );
  for (const table of ['"rateLimit"', "session"]) {
    const rows = await pool.query(`SELECT id FROM ${table} WHERE id LIKE $1`, [
      id + "%",
    ]);
    assert.deepEqual(rows.rows, [{ id: id + "-live" }]);
  }
  now += 3_599_999;
  await attempt();
  assert.equal(
    cleanup.mock.callCount(),
    3,
    "partial batches restore hourly interval",
  );
  now++;
  await attempt();
  assert.equal(cleanup.mock.callCount(), 4);
});

await test("failed cleanup waits one minute before retrying", async (t) => {
  assert.equal(process.env.TEST_DATABASE, "1");
  const { db, pool, baseURL } = createServices();
  t.after(() => pool.end());
  const { guard } = createAuthGuard(db, randomUUID(), "local", false);
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const cleanup = t.mock.method(db, "execute");
  cleanup.mock.mockImplementationOnce(() => {
    throw new Error("cleanup failed");
  });
  const attempt = () => guard(new Request(baseURL), "sign-out");
  await assert.rejects(attempt(), /cleanup failed/);
  now += 59_999;
  assert.equal(await attempt(), undefined);
  assert.equal(cleanup.mock.callCount(), 1);
  now++;
  assert.equal(await attempt(), undefined);
  assert.equal(cleanup.mock.callCount(), 2);
});
