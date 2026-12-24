import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";

import { createServices, getServices } from "../app/auth.server.ts";
import { action } from "../app/routes/auth.ts";

const secret = randomBytes(32).toString("hex");
const baseURL = "https://immune-graph-123.us-central1.run.app";
const google = JSON.stringify({
  web: {
    client_id: "test.apps.googleusercontent.com",
    client_secret: randomBytes(32).toString("hex"),
    redirect_uris: [baseURL + "/api/auth/callback/google"],
  },
});

function configure(environment: string, settings: object) {
  process.env.APP_ENV = environment;
  process.env.BETTER_AUTH_URL = baseURL;
  process.env.BETTER_AUTH_SECRET = JSON.stringify(settings);
  process.env.DATABASE_URL = `postgresql://immune_graph_${environment}:${secret}@test-pooler.us-east-2.aws.neon.tech/neondb?sslmode=verify-full&channel_binding=require`;
  process.env.GOOGLE_OAUTH_JSON = google;
}

for (const target of ["staging", "production"]) {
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
