import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { Pool } from "pg";

import { authFields, passkeyPlugin } from "../app/auth-config.server.ts";
import { createServices } from "../app/auth.server.ts";

// Recreate the previous release using its actual migrator, only in a new
// database inside the disposable Compose cluster. No external service calls.
assert.equal(process.env.APP_ENV, "local");
assert.equal(process.env.TEST_DATABASE, "1");
const owner = new URL(readFileSync(0, "utf8"));
const runtime = new URL(process.env.DATABASE_URL!);
assert.ok(owner.hostname === "127.0.0.1" && runtime.host === owner.host);
assert.equal(owner.username, "immune_graph_local");
assert.equal(runtime.username, "immune_graph_app");
const admin = new Pool({ connectionString: owner.href });

for (const complete of [true, false]) {
  const name = complete ? "passkeys" : "core";
  await test(`Drizzle adopts legacy ${name} without replacing accounts, grants or sessions`, async (t) => {
    const database = "migration_" + randomUUID().replaceAll("-", "");
    await admin.query("CREATE DATABASE " + database);
    owner.pathname = runtime.pathname = "/" + database;
    process.env.DATABASE_URL = runtime.href;
    const pool = new Pool({ connectionString: owner.href });
    t.after(() => pool.end());
    const plan = await getMigrations({
      ...authFields,
      database: pool,
      plugins: complete ? [passkeyPlugin(process.env.BETTER_AUTH_URL!)] : [],
    });
    await plan.runMigrations();
    await pool.query(`GRANT USAGE ON SCHEMA public TO immune_graph_app;
      GRANT SELECT, INSERT, UPDATE, DELETE ON public."user",public.session,public.account,public.verification,public."rateLimit" TO immune_graph_app`);
    if (complete)
      await pool.query(`
      CREATE UNIQUE INDEX passkey_unique_credential ON public.passkey ("credentialID");
      GRANT SELECT, INSERT, UPDATE (counter), DELETE ON public.passkey TO immune_graph_app;
      CREATE ROLE migration_reader NOLOGIN;
      GRANT SELECT ON public."user", public.account, public.passkey TO migration_reader;
    `);
    // Let the previous adapter issue the cookie, then read it through
    // Drizzle both before and after the first migration is recorded.
    const { auth, baseURL, pool: app } = createServices();
    t.after(() => app.end());
    const previous = betterAuth({
      ...authFields,
      database: app,
      baseURL,
      secret: process.env.BETTER_AUTH_SECRET,
      emailAndPassword: { enabled: true },
      telemetry: { enabled: false },
      logger: { disabled: true },
    });
    const response = await previous.handler(
      new Request(baseURL + "/api/auth/sign-up/email", {
        method: "POST",
        headers: { Origin: baseURL, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Legacy",
          email: randomUUID() + "@example.org",
          password: randomUUID(),
        }),
      }),
    );
    assert.equal(response.status, 200);
    const cookie = response.headers
      .getSetCookie()
      .map((line) => line.split(";")[0])
      .join("; ");
    const session = () =>
      auth.api.getSession({ headers: new Headers({ cookie }) });
    const userId = (await session())?.user.id;
    assert.ok(userId);
    await app.query('UPDATE "user" SET "savedPlace"=$1 WHERE id=$2', [
      "step=4",
      userId,
    ]);
    if (complete)
      await app.query(
        `INSERT INTO public.passkey (id,"userId","publicKey","credentialID",counter,"deviceType","backedUp")
      VALUES('legacy',$1,'test','test',3,'singleDevice',false)`,
        [userId],
      );
    const snapshot = async () =>
      (
        await pool.query(
          `
      SELECT c.oid, c.relname, c.relacl, a.attname, a.attacl FROM pg_class c
      JOIN pg_attribute a ON c.oid=a.attrelid AND a.attnum>0 AND NOT a.attisdropped
      WHERE c.relnamespace='public'::regnamespace AND c.relkind='r'
      AND ($1 OR c.relname!='passkey') ORDER BY c.oid,a.attname`,
          [complete],
        )
      ).rows;
    const migrate = (expected: number) => {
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
      assert.equal(result.status, expected, "Unexpected migration result");
      assert.equal(result.stdout.length, 0);
    };
    const before = await snapshot();
    await pool.query('ALTER TABLE "user" RENAME "savedPlace" TO "wrongName"');
    migrate(1);
    assert.equal(
      (await pool.query("SELECT to_regnamespace('drizzle') AS journal")).rows[0]
        .journal,
      null,
    );
    await pool.query('ALTER TABLE "user" RENAME "wrongName" TO "savedPlace"');
    migrate(0);
    migrate(0);
    assert.deepEqual(await snapshot(), before);
    const after = await session();
    assert.ok(after?.user.id === userId && after.user.savedPlace === "step=4");
    if (complete)
      assert.equal(
        (await app.query("SELECT counter FROM public.passkey")).rows[0].counter,
        3,
      );
    const grants =
      await app.query(`SELECT has_schema_privilege('drizzle','USAGE') AS ledger,
      has_column_privilege('public.passkey','counter','UPDATE') AS counter,
      has_column_privilege('public.passkey','publicKey','UPDATE') AS key`);
    assert.deepEqual(grants.rows, [
      { ledger: false, counter: true, key: false },
    ]);
    await pool.query(
      "UPDATE drizzle.__drizzle_migrations SET hash='unexpected'",
    );
    migrate(1);
  });
}
await admin.end();
