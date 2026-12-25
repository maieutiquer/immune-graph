import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";

import { getServices } from "../app/auth.server.ts";
import { loader } from "../app/routes/readyz.ts";

await test("concurrent readiness probes share one query and only successes are cached", async (t) => {
  process.env.APP_ENV = "local";
  process.env.BETTER_AUTH_URL = "http://localhost:4173";
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("hex");
  process.env.DATABASE_URL = "postgresql://127.0.0.1/test";
  const { pool } = getServices();
  t.after(() => pool.end());
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  let valid = true;
  const queries = t.mock.method(pool, "query", async () => ({
    rows: [{ valid }],
  }));
  const probes = await Promise.all(Array.from({ length: 10 }, () => loader()));
  assert.ok(probes.every((response) => response.status === 200));
  now += 1999;
  assert.equal((await loader()).status, 200);
  assert.equal(queries.mock.callCount(), 1);
  now++;
  const incidents = t.mock.method(console, "error", () => {});
  valid = false;
  assert.equal((await loader()).status, 503);
  assert.equal(incidents.mock.callCount(), 1);
  assert.match(incidents.mock.calls[0]?.arguments[0], /"operation":"schema"/);
  valid = true;
  assert.equal((await loader()).status, 200);
  assert.equal(queries.mock.callCount(), 3);
});
