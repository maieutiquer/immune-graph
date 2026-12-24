// Runs unmodified against a local image and the public Cloud Run URL.
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";

const [target = "http://127.0.0.1:8080", proxyHost] = process.argv.slice(2);
const url = new URL(target);
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
assert.ok(
  url.protocol === "https:" || (loopback && url.protocol === "http:"),
  "Use HTTPS outside localhost",
);
assert.ok(
  !proxyHost || loopback,
  "A simulated proxy is only valid on localhost",
);
const origin = proxyHost ? "https://" + proxyHost : url.origin;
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
    const health = await get("/healthz");
    assert.equal(health.status, 200, "Health endpoint unavailable");
    assert.equal((await health.json()).status, "ok");
    break;
  } catch (error) {
    if (Date.now() >= deadline) throw error;
    await sleep(1000);
  }
}
const ready = await get("/readyz");
assert.equal(
  ready.status,
  200,
  "Database or authentication configuration unavailable",
);
assert.equal((await ready.json()).status, "ready");
const page = await get("/?step=4&view=anatomy");
assert.equal(page.status, 200);
const html = await page.text();
assert.match(html, /Recognise the pair/);
assert.match(html, /T-cell zone/);
const asset = await get("/mark.svg");
assert.equal(asset.status, 200);
assert.match(asset.headers.get("content-type") ?? "", /^image\/svg\+xml/);
await asset.body.cancel();

function quiz(from) {
  return get("/_.data?index&step=5", {
    method: "POST",
    headers: {
      Origin: from,
      ...(proxyHost
        ? { "X-Forwarded-Proto": "https", "X-Forwarded-Host": proxyHost }
        : {}),
    },
    body: new URLSearchParams({ answer: "1" }),
  });
}
const response = await quiz(origin);
assert.equal(response.status, 200, "Quiz action failed. Check PUBLIC_HOST");
const result = await response.text();
assert.match(result, /"correct"/);
assert.match(result, /MHC II/);
if (proxyHost) {
  const unexpected = await quiz("https://unrelated.invalid");
  assert.equal(unexpected.status, 400, "Unlisted quiz origin was not rejected");
  await unexpected.body.cancel();
}
console.log(
  "Passed health, database, server rendering, artwork and quiz checks for",
  origin,
);
