import assert from "node:assert/strict";
import test from "node:test";

import { actionHosts } from "../react-router.config.ts";

await test("the proxy exception is limited to one explicit hostname", () => {
  assert.deepEqual(actionHosts(), []);
  assert.deepEqual(actionHosts(""), []);
  assert.deepEqual(actionHosts("Atlas-123.us-central1.run.app"), [
    "atlas-123.us-central1.run.app",
  ]);
  for (const host of [
    "*.run.app",
    "**.example.com",
    "https://atlas.example.com",
    "atlas.example.com/path",
    "atlas.example.com:8080",
    "one.example.com,two.example.com",
    "app..example.com",
    "invalid-.example.com",
    "127.0.0.1",
    " app.example.com",
    "x".repeat(64) + ".example.com",
  ]) {
    assert.throws(() => actionHosts(host), /PUBLIC_HOST/, host);
  }
});
