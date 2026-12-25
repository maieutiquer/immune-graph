// Runs unmodified against a local image and the public Cloud Run URL.
import assert from "node:assert/strict";
import { get as httpGet } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

const [target = "http://127.0.0.1:8080", publicHost, expectedRevision] =
  process.argv.slice(2);
const url = new URL(target);
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
assert.ok(
  url.protocol === "https:" || (loopback && url.protocol === "http:"),
  "Use HTTPS outside localhost",
);
assert.ok(
  !publicHost ||
    loopback ||
    /^(?:verify-\d+-\d+---)?immune-routes-[0-9]+\.[a-z0-9-]+\.run\.app$/.test(
      url.hostname,
    ),
  "Override the browser origin only for local tests or Cloud Run bootstrap",
);
// Exercise the real action allowlist before Google can issue the domain certificate.
// Only local container tests simulate HTTPS termination via proxy headers.
const proxyHost = loopback ? publicHost : undefined;
const origin = publicHost ? "https://" + publicHost : url.origin;
/**
 * @param {string} path
 * @param {RequestInit} [init]
 */
const get = (path, init = {}) =>
  fetch(new URL(path, url.origin), {
    signal: AbortSignal.timeout(15000),
    redirect: "error",
    ...init,
  });

// Cold starts and revision rollout can briefly delay readiness.
const deadline = Date.now() + 45000;
while (true) {
  try {
    const health = await get("/health");
    assert.equal(health.status, 200, "Health endpoint unavailable");
    const result = await health.json();
    assert.equal(result.status, "ok");
    if (expectedRevision) {
      assert.match(health.headers.get("cache-control") ?? "", /\bno-store\b/);
      if (process.env.IMAGE_SOURCE && process.env.ROLLBACK === "false")
        assert.equal(result.source, process.env.IMAGE_SOURCE);
      assert.equal(
        result.revision,
        expectedRevision === "legacy" ? undefined : expectedRevision,
        "Unexpected Cloud Run revision",
      );
    }
    break;
  } catch (error) {
    if (Date.now() >= deadline) throw error;
    await sleep(1000);
  }
}
// Simulated hosted containers are deliberately given no credentials.
// Always check readiness for the local test database and live deployments.
if (!proxyHost) {
  const token = process.env.READINESS_TOKEN;
  if (!loopback) {
    assert.ok(
      token,
      "Hosted readiness requires the Availability or Deploy workflow",
    );
    assert.ok(
      origin === "https://staging.immuneroutes.org" ||
        origin === "https://www.immuneroutes.org",
    );
  }
  const ready = await get("/readyz", {
    headers: !loopback && token ? { "X-Readiness-Token": token } : {},
  });
  assert.equal(
    ready.status,
    200,
    "Database or authentication configuration unavailable",
  );
  assert.equal((await ready.json()).status, "ready");
}
// Retained images must satisfy the stable document and action contracts.
// Only apply this checkout’s editorial expectations to the matching release.
const rollback = process.env.ROLLBACK === "true" && !loopback;
const page = await get(rollback ? "/" : "/?step=4&view=anatomy");
assert.equal(page.status, 200);
if (proxyHost || !loopback) {
  assert.match(
    page.headers.get("content-security-policy") ?? "",
    /script-src [^;]*'nonce-[^']+'/,
  );
  assert.equal(page.headers.get("x-content-type-options"), "nosniff");
  assert.equal(page.headers.get("cache-control"), "no-store");
  assert.equal(
    page.headers.get("referrer-policy"),
    "strict-origin-when-cross-origin",
  );
  assert.equal(
    page.headers.get("strict-transport-security"),
    "max-age=31536000",
  );
}
const html = await page.text();
if (rollback) {
  assert.match(page.headers.get("content-type") ?? "", /^text\/html/);
  assert.match(html, /<main\b/);
  assert.match(html, /"\/assets\/[\w.-]+\.js"/);
} else {
  assert.match(html, /Recognise the pair/);
  assert.match(html, /T-cell zone/);
}
const asset = await get("/mark.svg");
assert.equal(asset.status, 200);
assert.match(asset.headers.get("content-type") ?? "", /^image\/svg\+xml/);
await asset.body?.cancel();

// Node fetch replaces Host. Exercise the actual apex route with a local-only
// HTTP connection so this never changes routing on a public smoke request.
if (loopback && proxyHost === "www.immuneroutes.org") {
  const path = "/?step=4&view=anatomy";
  const redirect = await new Promise((resolve, reject) => {
    httpGet(
      new URL(path, url),
      {
        headers: { Host: "immuneroutes.org" },
        signal: AbortSignal.timeout(15000),
      },
      resolve,
    ).on("error", reject);
  });
  redirect.resume();
  assert.equal(redirect.statusCode, 308);
  assert.equal(redirect.headers.location, origin + path);
  assert.equal(redirect.headers["cache-control"], "no-store");
  assert.equal(
    redirect.headers["strict-transport-security"],
    "max-age=31536000",
  );
}

/** @param {string} from */
function quiz(from, forwardedHost = proxyHost) {
  return get("/_.data?index&step=5", {
    method: "POST",
    headers: {
      ...(from ? { Origin: from } : {}),
      ...(forwardedHost
        ? { "X-Forwarded-Proto": "https", "X-Forwarded-Host": forwardedHost }
        : {}),
    },
    body: new URLSearchParams({ answer: "1" }),
  });
}
const response = await quiz(origin);
assert.equal(
  response.status,
  200,
  "Quiz action failed. Check the runtime origin",
);
const result = await response.text();
assert.match(result, /"correct"/);
if (!rollback) assert.match(result, /MHC II/);
if (loopback) {
  const foreign = "unrelated.invalid";
  const invalidOrigins = ["https://" + foreign];
  if (proxyHost)
    invalidOrigins.push(
      "https://immuneroutes.org",
      proxyHost === "www.immuneroutes.org"
        ? "https://staging.immuneroutes.org"
        : "https://www.immuneroutes.org",
      "http://" + proxyHost,
      url.origin,
      "",
    );
  for (const from of invalidOrigins) {
    const unexpected = await quiz(from, foreign);
    assert.equal(
      unexpected.status,
      400,
      "Unexpected quiz origin accepted: " + from,
    );
    await unexpected.body?.cancel();
  }
}
console.log("Passed smoke checks for", url.origin, "with origin", origin);
