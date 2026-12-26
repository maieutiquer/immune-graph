import assert from "node:assert/strict";

import { getServices } from "../app/auth.server.ts";
import { loader as ready } from "../app/routes/readyz.ts";

assert.equal(process.env.APP_ENV, "local");
assert.equal(process.env.TEST_DATABASE, "1");
const url = new URL(process.env.DATABASE_URL ?? "");
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.username, "immune_routes_app");
const { pool } = getServices();
try {
  assert.equal((await ready()).status, 200, "Database readiness failed");
  if (process.argv[2] === "seed") {
    await pool.query(`
      INSERT INTO "user" (id, name, email, "emailVerified", "savedPlace")
        VALUES ('u', 'Test', 'upgrade@example.org', true, 'step=4');
      INSERT INTO account (id, "userId", "accountId", "providerId", "updatedAt")
        VALUES ('a','u','test','google',now());
      INSERT INTO passkey (id,"userId","publicKey","credentialID",counter,"deviceType","backedUp")
        VALUES ('k','u','test','test',1,'singleDevice',false);`);
  } else {
    assert.equal(process.argv[2], "verify");
    const { rows } = await pool.query(`
      SELECT "savedPlace", commentary, "accountId", "credentialID", counter::int
      FROM "user" u JOIN account a ON a."userId"=u.id JOIN passkey p ON p."userId"=u.id
      WHERE email='upgrade@example.org'`);
    assert.deepEqual(rows, [
      {
        savedPlace: "step=4",
        commentary: true,
        accountId: "test",
        credentialID: "test",
        counter: 1,
      },
    ]);
  }
} finally {
  await pool.end();
}
