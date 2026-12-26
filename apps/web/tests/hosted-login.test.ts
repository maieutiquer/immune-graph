import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";

import { createServices, getServices } from "../app/auth.server.ts";
import { withRequest } from "../app/report.server.ts";
import { setResponseHeaders } from "../app/response-headers.server.ts";
import { action, loader } from "../app/routes/auth.ts";

const secret = randomBytes(32).toString("hex");
const production = "https://www.immuneroutes.org";
const staging = "https://staging.immuneroutes.org";

function checkHeaders(headers: Headers, kind: "html" | "account" = "account") {
  assert.equal(headers.get("strict-transport-security"), "max-age=31536000");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(
    headers.get("referrer-policy"),
    kind === "html" ? "strict-origin-when-cross-origin" : "no-referrer",
  );
  assert.equal(
    headers.get("cache-control"),
    kind === "html" ? "no-store" : "private, no-store",
  );
}

function configure(environment: string, settings: object) {
  const baseURL = environment === "staging" ? staging : production;
  process.env.APP_ENV = environment;
  process.env.BETTER_AUTH_URL = baseURL;
  process.env.BETTER_AUTH_SECRET = JSON.stringify(settings);
  const host = "test-pooler.us-east-2.aws.neon.tech";
  process.env.DATABASE_URL = `postgresql://immune_routes_${environment}:${secret}@${host}/neondb?sslmode=verify-full&channel_binding=require`;
  process.env.GOOGLE_OAUTH_JSON = JSON.stringify({
    web: {
      client_id: "test.apps.googleusercontent.com",
      client_secret: randomBytes(32).toString("hex"),
      redirect_uris: [baseURL + "/api/auth/callback/google"],
    },
  });
}

await test("idle connection errors are private warnings without request metadata", async (t) => {
  configure("staging", { secret });
  const { pool } = createServices();
  t.after(() => pool.end());
  const warnings: string[] = [];
  t.mock.method(console, "warn", (line: string) => warnings.push(line));
  const incidents = t.mock.method(console, "error", () => {});
  // An idle client's socket can outlive the request that opened it.
  withRequest({ cloudTrace: "0123456789abcdef0123456789abcdef" }, () => {
    queueMicrotask(() =>
      pool.emit(
        "error",
        Object.assign(new Error(secret), { code: "ECONNRESET" }),
      ),
    );
  });
  await Promise.resolve();
  assert.equal(incidents.mock.callCount(), 0);
  assert.deepEqual(
    warnings.map((line) => JSON.parse(line)),
    [
      {
        severity: "WARNING",
        event: "idle_database_disconnect",
        errorClass: "Error",
        errorCode: "ECONNRESET",
      },
    ],
  );
});

for (const target of ["staging", "production"]) {
  await test(
    target +
      " protects Google sign-in and sends callback failures to the login dialog",
    async (t) => {
      configure(target, { secret });
      const html = new Headers();
      setResponseHeaders(html, "html");
      checkHeaders(html, "html");
      const services = createServices();
      const { baseURL, auth, pool } = services;
      t.after(() => pool.end());
      const cookies = [
        "first=1; HttpOnly; Secure",
        "second=2; HttpOnly; Secure",
      ];
      let response = Response.json({ url: "https://accounts.google.com/" });
      for (const cookie of cookies)
        response.headers.append("Set-Cookie", cookie);
      const handler = t.mock.method(auth, "handler", async () => response);
      let blocked = false;
      t.mock.method(services, "guard", async () =>
        blocked ? Response.json(null, { status: 429 }) : undefined,
      );
      const path = "sign-in/social";
      const request = new Request(baseURL + "/api/auth/" + path, {
        method: "POST",
        headers: { origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({ provider: "google", disableRedirect: true }),
      });
      const social = await action(
        { request, params: { "*": path } } as Parameters<typeof action>[0],
        () => services,
      );
      checkHeaders(social.headers);
      assert.deepEqual(social.headers.getSetCookie(), cookies);
      assert.deepEqual(await social.json(), {
        url: "https://accounts.google.com/",
      });

      const callback = async (location: string) => {
        const callbackRequest = new Request(
          baseURL + "/api/auth/callback/google",
          {
            headers: {
              Host: "unrelated.invalid",
              "X-Forwarded-Host": "unrelated.invalid",
            },
          },
        );
        const result = await loader(
          {
            request: callbackRequest,
            params: { "*": "callback/google" },
          } as Parameters<typeof loader>[0],
          () => services,
        );
        checkHeaders(result.headers);
        assert.equal(result.status, 302);
        assert.equal(result.headers.get("location"), baseURL + location);
        assert.equal(result.body, null);
        return result;
      };
      response = new Response(null, {
        status: 302,
        headers: { Location: "/?step=3" },
      });
      for (const cookie of cookies)
        response.headers.append("Set-Cookie", cookie);
      assert.deepEqual(
        (await callback("/?step=3")).headers.getSetCookie(),
        cookies,
      );
      response = Response.redirect(
        baseURL +
          "/?step=3&topic=bcr&answer=1&scene=2&error=denied&error_description=private#secret",
      );
      await callback("/?step=3&scene=2&topic=bcr&error=login");
      response = Response.redirect(baseURL + "/?step=3&answer=2&email=private");
      await callback("/?step=3");
      for (response of [
        Response.redirect(baseURL + "/?error=denied&error_description=private"),
        Response.redirect("https://unrelated.invalid"),
        Response.redirect(baseURL + "/api/account"),
        Response.json(null, { status: 400 }),
      ])
        await callback("/?error=login");
      const count = handler.mock.callCount();
      blocked = true;
      await callback("/?error=login");
      assert.equal(handler.mock.callCount(), count);
      blocked = false;
      handler.mock.mockImplementation(() => {
        throw new Error("unavailable");
      });
      const incidents = t.mock.method(console, "error", () => {});
      await callback("/?error=login");
      assert.equal(incidents.mock.callCount(), 1);
    },
  );

  await test(target + " account email sender and subjects", async (t) => {
    configure(target, {
      secret,
      resendKey: "re_" + randomBytes(16).toString("hex"),
      from: "login@example.org",
    });
    const { auth, pool } = createServices();
    t.after(() => pool.end());
    // Stub the mail budget and delivery. Never contact Neon or Resend.
    t.mock.method(pool, "query", async () => ({ rowCount: 1, rows: [[1]] }));
    const subjects: string[] = [];
    t.mock.method(
      globalThis,
      "fetch",
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        assert.equal(request.url, "https://api.resend.com/emails");
        const message = await request.json();
        assert.equal(message.from, "Immune Routes <login@example.org>");
        subjects.push(message.subject);
        return Response.json({ id: "test" });
      },
    );
    const plugin = auth.options.plugins.find((p) => p.id === "email-otp");
    assert.ok(plugin);
    for (const type of ["email-verification", "forget-password"] as const)
      await plugin.options.sendVerificationOTP({
        email: "test@example.org",
        otp: "123456",
        type,
      });

    assert.deepEqual(
      subjects,
      target === "staging"
        ? [
            "[Staging] Verify your email · Immune Routes",
            "[Staging] Reset your password · Immune Routes",
          ]
        : [
            "Verify your email · Immune Routes",
            "Reset your password · Immune Routes",
          ],
    );
  });

  await test(
    target + " rejects other origins and mismatched Google clients",
    () => {
      configure(target, { secret });
      const otherOrigin = target === "staging" ? production : staging;
      for (const host of [
        otherOrigin,
        "https://immuneroutes.org",
        "https://immune-routes-123.us-central1.run.app",
      ]) {
        process.env.BETTER_AUTH_URL = host;
        assert.throws(() => createServices(), /hosted account configuration/);
      }
      process.env.BETTER_AUTH_URL = target === "staging" ? staging : production;
      process.env.GOOGLE_OAUTH_JSON = process.env.GOOGLE_OAUTH_JSON!.replace(
        process.env.BETTER_AUTH_URL,
        otherOrigin,
      );
      assert.throws(() => createServices(), /redirect URI/);
    },
  );

  await test(
    target +
      " supports Google alone, and requires verification when email is configured",
    async () => {
      configure(target, { secret });
      const single = createServices();
      assert.deepEqual(single.methods, {
        google: true,
        passwordLogin: false,
        emailService: false,
      });
      assert.equal(single.auth.options.emailAndPassword.enabled, false);
      const { authCookies, createAuthCookie } = await single.auth.$context;
      for (const cookie of [
        ...Object.values(authCookies),
        createAuthCookie("state"),
        createAuthCookie("passkey_challenge"),
      ]) {
        assert.match(cookie.name, /^__Host-immune-routes\./);
        assert.equal(cookie.attributes.secure, true);
        assert.equal(cookie.attributes.path, "/");
        assert.equal(cookie.attributes.domain, undefined);
        assert.equal(cookie.attributes.httpOnly, true);
      }
      const logout = await single.auth.handler(
        new Request(single.baseURL + "/api/auth/sign-out", {
          method: "POST",
          headers: {
            origin: single.baseURL,
            "content-type": "application/json",
          },
          body: "{}",
        }),
      );
      assert.equal(logout.status, 200);
      const cleared = logout.headers.getSetCookie();
      assert.ok(
        cleared.some((cookie) =>
          cookie.startsWith("__Host-immune-routes.session_token="),
        ),
      );
      for (const cookie of cleared) {
        assert.match(cookie, /^__Host-immune-routes\./);
        assert.match(cookie, /; Secure/i);
        assert.match(cookie, /; HttpOnly/i);
        assert.match(cookie, /; Path=\/(?:;|$)/i);
        assert.doesNotMatch(cookie, /; Domain=/i);
      }
      await single.pool.end();

      configure(target, { secret, from: "login@example.org" });
      assert.throws(() => createServices(), /email configuration/);
      configure(target, {
        secret,
        resendKey: "re_" + randomBytes(16).toString("hex"),
        from: "login@example.org",
      });
      const both = createServices();
      assert.deepEqual(both.methods, {
        google: true,
        passwordLogin: true,
        emailService: true,
      });
      assert.equal(both.auth.options.emailAndPassword.enabled, true);
      assert.equal(
        both.auth.options.emailAndPassword.requireEmailVerification,
        true,
      );
      await both.pool.end();
    },
  );
}

await test("rejected and timed-out deliveries report only a fixed incident", async (t) => {
  configure("production", {
    secret,
    from: "login@example.org",
    resendKey: "re_private",
  });
  const { auth, pool } = createServices();
  t.after(() => pool.end());
  t.mock.method(pool, "query", async () => ({ rowCount: 1, rows: [[1]] }));
  const plugin = auth.options.plugins.find((p) => p.id === "email-otp");
  assert.ok(plugin);
  const incidents = t.mock.method(console, "error", () => {});
  const send = t.mock.method(globalThis, "fetch", async () => {
    throw new DOMException("private provider message", "TimeoutError");
  });
  for (const type of ["email-verification", "forget-password"] as const) {
    await plugin.options.sendVerificationOTP({
      email: "private@example.org",
      otp: "123456",
      type,
    });
    send.mock.mockImplementation(
      async () => new Response("private provider body", { status: 403 }),
    );
  }
  assert.equal(incidents.mock.callCount(), 2);
  for (const call of incidents.mock.calls) {
    assert.equal(call.arguments.length, 1);
    assert.deepEqual(JSON.parse(call.arguments[0]), {
      severity: "ERROR",
      "@type":
        "type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent",
      event: "email_delivery_error",
      message: "Account email delivery failed",
    });
  }
});

await test("Google-only mode blocks all credential and code requests before database access", async () => {
  const baseURL = production;
  configure("production", { secret });
  const social = new Request(baseURL + "/api/auth/sign-in/social", {
    method: "POST",
    headers: { origin: baseURL, "content-type": "application/json" },
    body: JSON.stringify({
      provider: "google",
      disableRedirect: true,
      scopes: ["extra"],
    }),
  });
  assert.equal(
    (
      await action({
        request: social,
        params: { "*": "sign-in/social" },
      } as Parameters<typeof action>[0])
    ).status,
    400,
  );
  for (const path of [
    "sign-up/email",
    "sign-in/email",
    "email-otp/send-verification-otp",
    "email-otp/request-password-reset",
    "email-otp/reset-password",
    "email-otp/verify-email",
  ]) {
    const request = new Request(baseURL + "/api/auth/" + path, {
      method: "POST",
      headers: { origin: baseURL, "content-type": "application/json" },
      body: "{}",
    });
    const result = await action({
      request,
      params: { "*": path },
    } as Parameters<typeof action>[0]);
    assert.equal(result.status, 404, path);
    checkHeaders(result.headers);
  }
  await getServices().pool.end();
});

await test("OAuth settings reject coerced credentials and substring redirect lists", () => {
  configure("production", { secret });
  const callback = production + "/api/auth/callback/google";
  const valid = {
    client_id: "client",
    client_secret: "test",
    redirect_uris: [callback],
  };
  for (const invalid of [
    { client_id: 123 },
    { client_secret: {} },
    { redirect_uris: callback + "/wrong" },
    { redirect_uris: [callback, null] },
    { redirect_uris: false },
  ]) {
    process.env.GOOGLE_OAUTH_JSON = JSON.stringify({
      web: { ...valid, ...invalid },
    });
    assert.throws(() => createServices(), /redirect URI/);
  }
});

await test("email signup rejects unreviewed fields and invalid names before database access", async (t) => {
  configure("staging", {
    secret,
    resendKey: "re_" + randomBytes(16).toString("hex"),
    from: "login@example.org",
  });
  const services = createServices();
  t.after(() => services.pool.end());
  const guard = t.mock.method(services, "guard", async () =>
    Response.json(null, { status: 429 }),
  );
  const path = "sign-up/email";
  for (const extra of [
    { name: " " },
    { name: "a".repeat(81) },
    { name: 42 },
    { image: "profile" },
    { emailVerified: true },
    { savedPlace: "step=3" },
    { commentary: false },
    { callbackURL: "/" },
  ]) {
    const request = new Request(staging + "/api/auth/" + path, {
      method: "POST",
      headers: { origin: staging, "content-type": "application/json" },
      body: JSON.stringify({
        name: "Sam",
        email: "sam@example.org",
        password: randomBytes(16).toString("hex"),
        ...extra,
      }),
    });
    const result = await action(
      { request, params: { "*": path } } as Parameters<typeof action>[0],
      () => services,
    );
    assert.equal(result.status, 400);
  }
  assert.equal(guard.mock.callCount(), 0);
});

await test("busy password routes reject before consuming database quotas", async (t) => {
  configure("staging", {
    secret,
    resendKey: "re_" + randomBytes(16).toString("hex"),
    from: "login@example.org",
  });
  const services = createServices();
  t.after(() => services.pool.end());
  const post = (path: string) =>
    action(
      {
        params: { "*": path },
        request: new Request(staging + "/api/auth/" + path, {
          method: "POST",
          headers: { origin: staging, "content-type": "application/json" },
          body: JSON.stringify({
            ...(path === "sign-up/email" && { name: "Sam" }),
            email: "sam@example.org",
            ...(path.startsWith("email-otp/") && { otp: "123456" }),
            password: randomBytes(16).toString("hex"),
          }),
        }),
      } as Parameters<typeof action>[0],
      () => services,
    );

  let release!: () => void;
  let full!: () => void;
  const occupied = new Promise<void>((resolve) => {
    full = resolve;
  });
  const capacity = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  t.mock.method(services, "guard", async () => {
    if (++calls === 3) full();
    await capacity;
  });
  const handler = t.mock.method(services.auth, "handler", async () =>
    Response.json({}),
  );
  t.mock.method(services, "hasCredential", async () => true);
  const paths = ["sign-up/email", "sign-in/email", "email-otp/reset-password"];
  const requests = paths.map(post);
  await occupied;
  try {
    for (const path of [...paths, "email-otp/verify-email"]) {
      const response = await post(path);
      assert.equal(response.status, 429);
      assert.equal(response.headers.get("Retry-After"), "2");
    }
    assert.equal(calls, 3);
    assert.equal(handler.mock.callCount(), 0);
  } finally {
    release();
  }
  for (const response of await Promise.all(requests))
    assert.equal(response.status, 200);
  assert.equal(handler.mock.callCount(), 3);
});
