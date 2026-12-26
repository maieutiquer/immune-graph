import assert from "node:assert/strict";
import test from "node:test";

import { redirectApexDocument } from "../app/redirect.server.ts";

const apex = "https://immuneroutes.org";
const canonical = "https://www.immuneroutes.org";

await test("the production apex preserves shared atlas links on GET and HEAD", () => {
  process.env.APP_ENV = "production";
  const view =
    "/?journey=complement&step=4&view=anatomy&topic=location&scene=3&evidence=1";
  for (const method of ["GET", "HEAD"]) {
    const response = redirectApexDocument(
      new Request(apex + view, {
        method,
        headers: { "X-Forwarded-Host": "unrelated.invalid" },
      }),
    );
    assert.ok(response);
    assert.equal(response.status, 308);
    assert.equal(response.headers.get("location"), canonical + view);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(
      response.headers.get("strict-transport-security"),
      "max-age=31536000",
    );
    assert.equal(response.body, null);
  }
});

await test("the redirect carries no credentials or arbitrary destinations", () => {
  process.env.APP_ENV = "production";
  const request = new Request(
    apex +
      "/?next=//unrelated.invalid&code=example&state=login&token=test&step=2",
    { headers: { Cookie: "example=test", Authorization: "Bearer example" } },
  );
  const response = redirectApexDocument(request);
  assert.ok(response);
  assert.equal(response.headers.get("location"), canonical + "/?step=2");
  assert.equal(response.headers.has("set-cookie"), false);
  assert.equal(response.headers.has("authorization"), false);
});

await test("public notices use the atlas consent origin and discard all query parameters", () => {
  process.env.APP_ENV = "production";
  for (const method of ["GET", "HEAD"]) {
    for (const path of [
      "/privacy",
      "/terms",
      "/contact",
      "/science",
      "/guide",
      "/about",
      "/engineering",
      "/releases",
    ]) {
      const response = redirectApexDocument(
        new Request(apex + path.toUpperCase() + "/?topic=private&code=secret", {
          method,
        }),
      );
      assert.equal(response?.status, 308);
      assert.equal(response?.headers.get("location"), canonical + path);
    }
  }
  assert.equal(
    redirectApexDocument(new Request(apex + "/%70rivacy"))?.headers.get(
      "location",
    ),
    canonical + "/privacy",
  );
  assert.equal(
    redirectApexDocument(new Request(apex + "/privacy", { method: "POST" })),
    undefined,
  );
});

await test("evidence redirects preserve only a claim identifier", () => {
  process.env.APP_ENV = "production";
  for (const [url, suffix] of [
    ["/Evidence/?claim=C-001&q=private&code=secret", "?claim=C-001"],
    ["/evidence?claim=not-an-id", ""],
    ["/evidence", ""],
  ]) {
    const response = redirectApexDocument(new Request(apex + url));
    assert.equal(
      response?.headers.get("location"),
      canonical + "/evidence" + suffix,
    );
  }
});

await test("only the production apex documents redirect", () => {
  process.env.APP_ENV = "production";
  for (const url of [
    canonical,
    "https://staging.immuneroutes.org",
    "https://verify-123-1---immune-routes-123.us-central1.run.app",
    "https://immuneroutes.org.unrelated.invalid",
    apex + "//unrelated.invalid/",
    apex + "/api/auth/callback/google?code=example",
    apex + "/api/account",
    apex + "/_.data?index",
    apex + "/mark.svg",
    apex + "/privacy/extra",
    apex + "/privacy.data",
    apex + "/%zz",
    canonical + "/privacy",
    apex + "/health",
    apex + "/readyz",
  ]) {
    const request = new Request(url, {
      headers: { "X-Forwarded-Host": "immuneroutes.org" },
    });
    assert.equal(redirectApexDocument(request), undefined, url);
  }
  for (const method of ["POST", "PUT", "DELETE", "OPTIONS"])
    assert.equal(
      redirectApexDocument(new Request(apex, { method })),
      undefined,
    );
  for (const environment of ["staging", "local"]) {
    process.env.APP_ENV = environment;
    assert.equal(redirectApexDocument(new Request(apex)), undefined);
  }
});
