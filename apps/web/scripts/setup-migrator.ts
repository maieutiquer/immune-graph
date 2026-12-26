// Operator only. Pipe the generated direct login straight to Secret Manager.
import { randomBytes } from "node:crypto";
import { text } from "node:stream/consumers";

import { Client } from "pg";

import { tablePolicies } from "../app/table-policy.server.ts";

async function setup() {
  const target = process.argv[2] ?? "";
  const local = target === "local";
  if (
    process.stdout.isTTY ||
    !["local", "staging", "production"].includes(target)
  )
    throw new Error();
  const [input = "", expectedHost, extra] = local
    ? [process.env.DATABASE_URL]
    : (await text(process.stdin)).trim().split(/\r?\n/);
  const url = new URL(input);
  if (!["postgresql:", "postgres:"].includes(url.protocol) || !url.password)
    throw new Error();
  if (local) {
    if (process.env.APP_ENV !== "local" || url.hostname !== "127.0.0.1")
      throw new Error();
  } else {
    if (
      extra !== undefined ||
      expectedHost !== url.hostname ||
      !url.hostname.endsWith(".neon.tech") ||
      url.hostname.split(".")[0]?.endsWith("-pooler") ||
      url.username !== "neondb_owner" ||
      url.pathname !== "/neondb"
    )
      throw new Error();
    url.search = "?sslmode=verify-full&channel_binding=require";
  }

  const client = new Client({
    connectionString: url.href,
    enableChannelBinding: !local,
    connectionTimeoutMillis: 15000,
  });
  const role = "immune_routes_migrator_" + target;
  const password = randomBytes(32).toString("hex");
  try {
    await client.connect();
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout='4s'");
    await client.query("SET LOCAL transaction_timeout='60s'");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('immune-routes:migrate'))",
    );
    const runtime = local ? "immune_routes_app" : "immune_routes_" + target;
    if (
      !(await client.query("SELECT FROM pg_roles WHERE rolname=$1", [runtime]))
        .rowCount
    )
      throw new Error();
    const tables = await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
    );
    if (
      !tables.rowCount ||
      tables.rows.some(
        ({ tablename }) => !tablePolicies.some((p) => p.table === tablename),
      )
    )
      throw new Error();
    await client.query(
      "SELECT set_config('atlas.migration_password',$1,true)",
      [password],
    );
    await client.query(`DO $$ BEGIN
      EXECUTE format('CREATE ROLE ${role} LOGIN NOINHERIT CONNECTION LIMIT 2 PASSWORD %L',
        current_setting('atlas.migration_password'));
    END $$`);
    // Keep the operator able to migrate manually. Never grant the reverse membership.
    await client.query(
      `GRANT ${role} TO CURRENT_USER WITH INHERIT TRUE, SET TRUE`,
    );
    // Drizzle issues CREATE SCHEMA IF NOT EXISTS even on initialized databases.
    await client.query(
      `GRANT CREATE ON DATABASE ${local ? "immune_routes" : "neondb"} TO ${role}`,
    );
    await client.query(`GRANT USAGE, CREATE ON SCHEMA public TO ${role}`);
    await client.query(`GRANT USAGE ON SCHEMA drizzle TO ${role}`);
    await client.query(
      `GRANT SELECT, INSERT ON drizzle.__drizzle_migrations TO ${role}`,
    );
    await client.query(
      `GRANT USAGE ON SEQUENCE drizzle.__drizzle_migrations_id_seq TO ${role}`,
    );
    for (const { tablename } of tables.rows) {
      await client.query(`ALTER TABLE public."${tablename}" OWNER TO ${role}`);
    }
    await client.query("COMMIT");
    url.username = role;
    url.password = password;
    process.stdout.write(url.href);
  } finally {
    await client.end();
  }
}

try {
  await setup();
} catch (error) {
  const code =
    error instanceof Error && "code" in error ? String(error.code) : "";
  console.error(
    "Migration login setup failed." +
      (/^[0-9A-Z]{5}$/.test(code) ? " SQLSTATE " + code : ""),
  );
  process.exitCode = 1;
}
