import assert from "node:assert/strict";
import test from "node:test";

import { clientNetwork, readAuthBody } from "../app/auth-guard.server.ts";

await test("direct Cloud Run throttling uses only the last hop and canonical networks", () => {
  const network = (chain: string) =>
    clientNetwork(
      new Headers({
        "X-Forwarded-For": chain,
        "X-Real-IP": "198.51.100.55",
        "CF-Connecting-IP": "203.0.113.1",
      }),
    );
  assert.equal(network("198.51.100.23, ::ffff:192.0.2.33"), "192.0.2.33");
  assert.equal(network("forged, 192.0.2.33"), "192.0.2.33");
  assert.equal(network("2001:DB8:0:1::1"), network("2001:db8:0:1:abcd::2"));
  assert.notEqual(network("2001:db8:0:2::1"), network("2001:db8:0:1::1"));
  assert.equal(network("192.0.2.55, invalid"), "unknown");
  assert.equal(network(""), "unknown");
});

await test("auth JSON size is bounded without trusting Content-Length", async () => {
  function request(body: string, type = "application/json") {
    return new Request("https://atlas.example.org", {
      method: "POST",
      headers: { "Content-Type": type },
      body,
    });
  }
  const valid = request('{"valid":true}');
  assert.deepEqual(await readAuthBody(valid), { valid: true });
  assert.deepEqual(await valid.json(), { valid: true });
  for (const [input, status] of [
    [request("[]"), 400],
    [request("bad"), 400],
    [request("{}", "text/plain"), 415],
    [request(JSON.stringify({ value: "🧪".repeat(2200) })), 413],
  ] as const) {
    const result = await readAuthBody(input);
    assert.ok(result instanceof Response);
    assert.equal(result.status, status);
  }
});
