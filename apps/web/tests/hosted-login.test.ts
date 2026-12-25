import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";

import { createServices, getServices } from "../app/auth.server.ts";
import { action } from "../app/routes/auth.ts";

const secret = randomBytes(32).toString("hex");
const production = "https://immuneroutes.org";
const staging = "https://staging.immuneroutes.org";

function configure(environment: string, settings: object) {
  const baseURL = environment === "staging" ? staging : production;
  process.env.APP_ENV = environment;
  process.env.BETTER_AUTH_URL = baseURL;
  process.env.BETTER_AUTH_SECRET = JSON.stringify(settings);
  process.env.DATABASE_URL = `postgresql://immune_graph_${environment}:${secret}@test-pooler.us-east-2.aws.neon.tech/neondb?sslmode=verify-full&channel_binding=require`;
  process.env.GOOGLE_OAUTH_JSON = JSON.stringify({
    web: {
      client_id: "test.apps.googleusercontent.com",
      client_secret: randomBytes(32).toString("hex"),
      redirect_uris: [baseURL + "/api/auth/callback/google"],
    },
  });
}

for (const target of ["staging", "production"]) {
  await test(target + " account email subjects", async (t) => {
    configure(target, {
      secret,
      resendKey: "re_" + randomBytes(16).toString("hex"),
      from: "login@example.org",
    });
    const { auth, pool } = createServices();
    t.after(() => pool.end());
    // Stub the mail budget and delivery. Never contact Neon or Resend.
    t.mock.method(pool, "query", async () => ({ rowCount: 1 }));
    const subjects: string[] = [];
    t.mock.method(
      globalThis,
      "fetch",
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        assert.equal(request.url, "https://api.resend.com/emails");
        subjects.push((await request.json()).subject);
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
            "[Staging] Verify your email · Immune Graph",
            "[Staging] Reset your password · Immune Graph",
          ]
        : [
            "Verify your email · Immune Graph",
            "Reset your password · Immune Graph",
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
        "https://immune-graph-123.us-central1.run.app",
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
      assert.equal(single.auth.options.advanced.useSecureCookies, true);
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

await test("Google-only mode blocks all credential and code requests before database access", async () => {
  const baseURL = production;
  configure("production", { secret });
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
  }
  await getServices().pool.end();
});
