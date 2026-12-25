import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import { Client } from "pg";

// Use a separate database in the disposable Compose cluster. Negative tests
// deliberately invalidate privileges and migration history in this database.
assert.equal(process.env.APP_ENV, "local");
assert.equal(process.env.TEST_DATABASE, "1");
const owner = new URL(readFileSync(0, "utf8"));
const runtime = new URL(process.env.DATABASE_URL!);
assert.ok(owner.hostname === "127.0.0.1" && runtime.host === owner.host);
assert.equal(owner.username, "immune_graph_local");
assert.equal(runtime.username, "immune_graph_app");

function migrate(error?: RegExp) {
  const result = spawnSync(
    process.execPath,
    ["apps/web/scripts/migrate.ts", "local"],
    {
      env: {
        ...process.env,
        DATABASE_URL: owner.href,
        IG_APP_PASSWORD: runtime.password,
      },
    },
  );
  assert.equal(result.status, error ? 1 : 0, "Unexpected migration result");
  assert.equal(result.stdout.length, 0);
  if (error)
    assert.ok(
      error.test(result.stderr.toString()),
      "Unexpected migration failure",
    );
}

await test("fresh Drizzle migrations repeat safely and reject altered history or grants", async (t) => {
  const database = "migration_" + randomUUID().replaceAll("-", "");
  const admin = new Client({ connectionString: owner.href });
  await admin.connect();
  try {
    await admin.query("CREATE DATABASE " + database);
  } finally {
    await admin.end();
  }
  owner.pathname = runtime.pathname = "/" + database;
  const operator = new Client({ connectionString: owner.href });
  await operator.connect();
  t.after(() => operator.end());
  migrate();
  const app = new Client({ connectionString: runtime.href });
  await app.connect();
  t.after(() => app.end());
  const history = async () =>
    (
      await operator.query(
        "SELECT * FROM drizzle.__drizzle_migrations ORDER BY id",
      )
    ).rows;
  const before = await history();
  assert.ok(before.length);
  const grants =
    await app.query(`SELECT has_schema_privilege('drizzle','USAGE') AS ledger,
      has_column_privilege('public.passkey','counter','UPDATE') AS counter,
      has_column_privilege('public.passkey','publicKey','UPDATE') AS key`);
  assert.deepEqual(grants.rows, [{ ledger: false, counter: true, key: false }]);
  await app.query(`INSERT INTO "user" (id,name,email,"emailVerified","savedPlace")
    VALUES ('a','Sam','a@example.org',true,'step=4'),('b','Alex','b@example.org',true,NULL)`);
  migrate();
  assert.deepEqual(await history(), before);
  assert.equal(
    (await app.query(`SELECT "savedPlace" FROM "user" WHERE id='a'`)).rows[0]
      .savedPlace,
    "step=4",
  );

  await t.test(
    "provider identities are unique within each provider",
    async () => {
      const add = (id: string, provider: string, user: string) =>
        app.query(
          `INSERT INTO account (id,"accountId","providerId","userId","updatedAt")
      VALUES ($1,'external-id',$2,$3,now())`,
          [id, provider, user],
        );
      await add("1", "google", "a");
      await assert.rejects(add("2", "google", "b"), {
        code: "23505",
        constraint: "account_provider_identity",
      });
      await add("3", "other", "b");
    },
  );

  await t.test(
    "WebAuthn counters support the full unsigned four-byte range",
    async () => {
      await app.query(`INSERT INTO passkey (id,"userId","publicKey","credentialID",counter,"deviceType","backedUp")
      VALUES ('key','a','test','test',4294967295,'singleDevice',false)`);
      await app.query("UPDATE passkey SET counter=0");
      for (const counter of [-1, 4294967296])
        await assert.rejects(
          app.query("UPDATE passkey SET counter=$1", [counter]),
          { code: "23514", constraint: "passkey_counter_range" },
        );
    },
  );

  await operator.query(
    "REVOKE UPDATE (counter) ON passkey FROM immune_graph_app",
  );
  migrate(/runtime permissions/);
  await operator.query("GRANT UPDATE (counter) ON passkey TO immune_graph_app");
  await operator.query(
    "UPDATE drizzle.__drizzle_migrations SET hash='unexpected'",
  );
  migrate(/history differs/);
  await operator.query("ALTER SCHEMA drizzle RENAME TO missing_history");
  migrate(/without a migration journal/);
});
