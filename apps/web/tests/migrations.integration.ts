import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

import { Client } from "pg";

import { getServices } from "../app/auth.server.ts";
import { databaseReady } from "../app/database-ready.server.ts";
import { loader as readiness } from "../app/routes/readyz.ts";
import { grantBackupAccess } from "../scripts/backup-grants.ts";

// Use a separate database in the disposable Compose cluster. Negative tests
// deliberately invalidate privileges and migration history in this database.
assert.equal(process.env.APP_ENV, "local");
assert.equal(process.env.TEST_DATABASE, "1");
const owner = new URL(readFileSync(0, "utf8"));
const runtime = new URL(process.env.DATABASE_URL!);
assert.ok(owner.hostname === "127.0.0.1" && runtime.host === owner.host);
assert.equal(owner.username, "immune_routes_local");
assert.equal(runtime.username, "immune_routes_app");

function migrate(error?: RegExp, script = "apps/web/scripts/migrate.ts") {
  const result = spawnSync(process.execPath, [script, "local"], {
    env: {
      ...process.env,
      DATABASE_URL: owner.href,
      IR_APP_PASSWORD: runtime.password,
    },
  });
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
  process.env.DATABASE_URL = runtime.href;
  const { pool: app } = getServices();
  t.after(() => app.end());
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  assert.equal((await readiness()).status, 200);
  await t.test(
    "runtime readiness checks each effective timeout on a fresh connection",
    async () => {
      const client = new Client({ connectionString: runtime.href });
      await client.connect();
      try {
        assert.equal(await databaseReady(client), true);
        for (const setting of [
          "statement_timeout",
          "lock_timeout",
          "idle_in_transaction_session_timeout",
        ]) {
          await client.query("SET " + setting + " = 0");
          assert.equal(await databaseReady(client), false, setting);
          await client.query("RESET " + setting);
          assert.equal(await databaseReady(client), true, setting);
        }
      } finally {
        await client.end();
      }
    },
  );
  await t.test(
    "migration sets only standard timeouts and rejects stale pool connections",
    async () => {
      await operator.query("ALTER ROLE immune_routes_app RESET ALL");
      const stale = new Client({ connectionString: runtime.href });
      await stale.connect();
      try {
        const readyAsOwner = () => databaseReady(operator, "immune_routes_app");
        assert.equal(await readyAsOwner(), false);
        assert.equal(await databaseReady(stale), false);
        await operator.query("GRANT TRUNCATE ON passkey TO immune_routes_app");
        try {
          migrate(/runtime permissions or schema/);
          assert.equal(await readyAsOwner(), false);
        } finally {
          await operator.query(
            "REVOKE TRUNCATE ON passkey FROM immune_routes_app",
          );
        }
        migrate();
        const defaults = await operator.query(
          "SELECT unnest(rolconfig) AS setting FROM pg_roles WHERE rolname='immune_routes_app' ORDER BY setting",
        );
        assert.deepEqual(defaults.rows, [
          { setting: "idle_in_transaction_session_timeout=15s" },
          { setting: "lock_timeout=4s" },
          { setting: "statement_timeout=8s" },
        ]);
        assert.equal(await readyAsOwner(), true);
        assert.equal(await databaseReady(stale), false);
        assert.equal(await databaseReady(app), true);
        for (const setting of [
          "statement_timeout",
          "lock_timeout",
          "idle_in_transaction_session_timeout",
        ]) {
          await operator.query("ALTER ROLE immune_routes_app RESET " + setting);
          assert.equal(await readyAsOwner(), false, setting);
          assert.equal(await databaseReady(app), false, setting);
          migrate();
        }
      } finally {
        await stale.end();
        migrate();
      }
    },
  );
  await t.test(
    "the owner check rejects conflicting database-specific timeout overrides",
    async () => {
      const role = "ALTER ROLE immune_routes_app IN DATABASE " + database;
      await operator.query(role + " SET statement_timeout = 0");
      try {
        migrate(/database-specific runtime timeout overrides/);
      } finally {
        await operator.query(role + " RESET statement_timeout");
      }
      migrate();
    },
  );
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

  await t.test("backup reader can only read durable tables", async () => {
    const reader = "immune_routes_backup_staging";
    await operator.query("BEGIN");
    try {
      await operator.query(`CREATE ROLE ${reader} LOGIN NOINHERIT`);
      await grantBackupAccess(operator, reader);
      const access = await operator.query<{ tablename: string }>(
        `SELECT relname AS tablename FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'
          AND has_any_column_privilege($1::name, oid, 'SELECT')
          ORDER BY tablename`,
        [reader],
      );
      assert.deepEqual(
        access.rows.map(({ tablename }) => tablename),
        ["account", "passkey", "user"],
      );
      for (const change of [
        "GRANT SELECT (token) ON session",
        "GRANT INSERT (id) ON account",
        "GRANT TRUNCATE ON passkey",
      ]) {
        await operator.query("SAVEPOINT drift");
        await operator.query(`${change} TO ${reader}`);
        await assert.rejects(
          grantBackupAccess(operator, reader),
          /backup permissions/,
        );
        await operator.query("ROLLBACK TO drift");
      }
    } finally {
      await operator.query("ROLLBACK");
    }
  });

  await t.test(
    "only declared public relations may grant runtime access",
    async () => {
      await operator.query(
        "CREATE TABLE extra (id text); CREATE VIEW extra_view AS SELECT id FROM extra",
      );
      try {
        assert.equal(await databaseReady(app), true);
        for (const [permission, recipient] of [
          ["SELECT (id) ON extra", "immune_routes_app"],
          ["INSERT (id) ON extra", "PUBLIC"],
          ["DELETE ON extra", "immune_routes_app"],
          ["SELECT ON extra_view", "PUBLIC"],
        ]) {
          await operator.query(`GRANT ${permission} TO ${recipient}`);
          try {
            assert.equal(await databaseReady(app), false, permission);
            migrate(/runtime permissions or schema/);
          } finally {
            await operator.query(`REVOKE ${permission} FROM ${recipient}`);
          }
          assert.equal(await databaseReady(app), true);
        }
      } finally {
        await operator.query("DROP VIEW extra_view; DROP TABLE extra");
      }
    },
  );

  for (const [change, restore] of [
    [
      'GRANT TRUNCATE ON "user" TO immune_routes_app',
      'REVOKE TRUNCATE ON "user" FROM immune_routes_app',
    ],
    [
      'GRANT REFERENCES ("id") ON account TO immune_routes_app',
      'REVOKE REFERENCES ("id") ON account FROM immune_routes_app',
    ],
    [
      "GRANT UPDATE (counter) ON passkey TO immune_routes_app WITH GRANT OPTION",
      "REVOKE GRANT OPTION FOR UPDATE (counter) ON passkey FROM immune_routes_app",
    ],
    [
      "REVOKE UPDATE (counter) ON passkey FROM immune_routes_app",
      "GRANT UPDATE (counter) ON passkey TO immune_routes_app",
    ],
    [
      'GRANT UPDATE ("userId") ON passkey TO immune_routes_app',
      'REVOKE UPDATE ("userId") ON passkey FROM immune_routes_app',
    ],
    [
      'REVOKE INSERT ON "rateLimit" FROM immune_routes_app',
      'GRANT INSERT ON "rateLimit" TO immune_routes_app',
    ],
    [
      'ALTER TABLE session RENAME COLUMN "expiresAt" TO missing',
      'ALTER TABLE session RENAME COLUMN missing TO "expiresAt"',
    ],
    [
      "ALTER TABLE verification RENAME TO missing",
      "ALTER TABLE missing RENAME TO verification",
    ],
  ] as const) {
    await t.test(`readiness and migration reject ${change}`, async () => {
      await operator.query(change);
      now += 2000; // Expire the last healthy probe before checking drift.
      try {
        const response = await readiness();
        assert.equal(response.status, 503);
        assert.deepEqual(await response.json(), { status: "unavailable" });
        migrate(/runtime permissions or schema/);
      } finally {
        await operator.query(restore);
      }
      assert.equal((await readiness()).status, 200);
    });
  }
  // Append a migration in a private copy without changing the checked-in history.
  const fixture = mkdtempSync(join(tmpdir(), "ir-upgrade-"));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  const script = join(fixture, "scripts", "migrate.ts");
  await t.test(
    "upgrades grant only declared tables and reject existing permission drift",
    async () => {
      for (const dir of ["app", "node_modules"])
        symlinkSync(resolve("apps/web", dir), join(fixture, dir), "dir");
      cpSync("apps/web/package.json", join(fixture, "package.json"));
      cpSync("apps/web/drizzle", join(fixture, "drizzle"), { recursive: true });
      const upgrade = join(fixture, "drizzle", "20990101000000_upgrade");
      mkdirSync(upgrade);
      writeFileSync(
        join(upgrade, "migration.sql"),
        `CREATE TABLE "rateLimit" (LIKE previous_limits INCLUDING ALL);
--> statement-breakpoint
CREATE TABLE private_data (id text PRIMARY KEY);`,
      );
      cpSync("apps/web/scripts/migrate.ts", script);
      await operator.query('ALTER TABLE "rateLimit" RENAME TO previous_limits');
      // A rename retains the original table's grants. Review and remove
      // them explicitly before granting access to the replacement.
      migrate(/runtime permissions or schema/, script);
      assert.deepEqual(await history(), before);
      await operator.query(
        "REVOKE ALL ON previous_limits FROM immune_routes_app",
      );
      await operator.query("REVOKE DELETE ON account FROM immune_routes_app");
      migrate(/runtime permissions or schema/, script);
      assert.deepEqual(await history(), before);
      await operator.query("GRANT DELETE ON account TO immune_routes_app");
      migrate(undefined, script);
      assert.equal((await history()).length, before.length + 1);
      now += 2000;
      assert.equal((await readiness()).status, 200);
      const access = await app.query(
        "SELECT has_table_privilege('private_data', 'SELECT,INSERT,UPDATE,DELETE') AS allowed",
      );
      assert.equal(access.rows[0].allowed, false);
    },
  );

  await operator.query(
    "UPDATE drizzle.__drizzle_migrations SET hash='unexpected'",
  );
  migrate(/history differs/, script);
  await operator.query("ALTER SCHEMA drizzle RENAME TO missing_history");
  migrate(/without a migration journal/, script);
});
