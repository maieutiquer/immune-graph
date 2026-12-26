import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";

import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as applyMigrations } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

import { databaseReady } from "../app/database-ready.server.ts";
import { tablePolicies } from "../app/table-policy.server.ts";

async function applicationTables(client: Client) {
  const { rows } = await client.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename = ANY($1)",
    [tablePolicies.map(({ table }) => table)],
  );
  return new Set(rows.map(({ tablename }) => tablename));
}

// These operator messages never contain SQL, connection strings or role secrets.
class MigrationError extends Error {}

async function checkHistory(
  client: Client,
  folder: string,
  existing: Set<string>,
  complete = false,
) {
  const local = readMigrationFiles({ migrationsFolder: folder });
  if (!local.length)
    throw new MigrationError("Missing Drizzle migration files.");
  const ledger = await client.query(
    "SELECT to_regclass('drizzle.__drizzle_migrations') AS journal",
  );
  if (!ledger.rows[0].journal) {
    // Refuse to adopt untracked application tables or infer a baseline.
    if (existing.size)
      throw new MigrationError(
        "Account tables exist without a migration journal. Check the target.",
      );
    return false;
  }
  // Drizzle RC compares names. Also require an unmodified prefix of the SQL history.
  const history = await client.query(
    "SELECT name, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id",
  );
  if (
    !history.rowCount ||
    (complete && history.rowCount !== local.length) ||
    history.rows.some(
      ({ name, hash, created_at }, i) =>
        !local[i] ||
        local[i].name !== name ||
        local[i].hash !== hash ||
        local[i].folderMillis !== Number(created_at),
    )
  )
    throw new MigrationError(
      "Migration history differs. Check the target and restore the original migrations.",
    );
  return true;
}

async function migrate() {
  const [, , mode = "", target = ""] = process.argv;
  if (!["local", "migrate", "provision", "release"].includes(mode))
    throw new Error("Invalid mode");
  const release = mode === "release";
  const local = mode === "local" || (release && target === "local");
  if (
    !local &&
    (process.stdin.isTTY || (mode === "provision" && process.stdout.isTTY))
  ) {
    console.error(
      "Pipe the direct owner URL on stdin. Provisioning also requires private output redirection.",
    );
    process.exitCode = 1;
    return;
  }
  const url = new URL(
    local
      ? (process.env.DATABASE_URL ?? "")
      : release
        ? readFileSync("/migration/url", "utf8").trim()
        : (await text(process.stdin)).trim(),
  );
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("Expected PostgreSQL");
  if (local) {
    if (
      process.env.APP_ENV !== "local" ||
      !["127.0.0.1", "db"].includes(url.hostname)
    )
      throw new Error("Local migrations require Compose");
  } else {
    if (
      !url.hostname.endsWith(".neon.tech") ||
      url.hostname.split(".")[0]?.endsWith("-pooler") ||
      (release && url.pathname !== "/neondb") ||
      !url.password
    )
      throw new Error("Use a direct Neon URL");
    url.search = "?sslmode=verify-full&channel_binding=require";
  }
  if (!local && !["staging", "production"].includes(target))
    throw new Error("Expected staging or production");

  const migrator = "immune_routes_migrator_" + target;
  if (release && url.username !== migrator)
    throw new MigrationError("Wrong migration login for this environment.");
  const client = new Client({
    connectionString: url.href,
    connectionTimeoutMillis: 15000,
    enableChannelBinding: !local,
  });
  const role = local ? "immune_routes_app" : "immune_routes_" + target;
  const password =
    local && !release
      ? process.env.IR_APP_PASSWORD
      : randomBytes(32).toString("hex");
  if (!password || !/^[a-f0-9]{64}$/.test(password))
    throw new Error("Invalid generated password");
  try {
    await client.connect();
    const version = await client.query("SHOW server_version_num");
    if (!/^19\d{4}$/.test(version.rows[0].server_version_num))
      throw new MigrationError("Expected a PostgreSQL 19 database.");
    // Bound the entire migration on this direct, short-lived owner connection.
    await client.query("SET transaction_timeout = '90s'");
    const db = drizzle({ client, paramsInErrors: false });
    const migrationsFolder = fileURLToPath(
      new URL("../drizzle/", import.meta.url),
    );
    await db.transaction(async (tx) => {
      // Serialize initial setup, migration journal and grants as a unit.
      await client.query("SET LOCAL search_path = public");
      await client.query("SET LOCAL lock_timeout = '10s'");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('immune-routes:migrate'))",
      );
      const runtime = await client.query(
        "SELECT 1 FROM pg_roles WHERE rolname=$1",
        [role],
      );
      const existing = await applicationTables(client);
      const initialized = await checkHistory(
        client,
        migrationsFolder,
        existing,
      );
      if ((release || mode === "migrate") && !initialized)
        throw new MigrationError(
          "Missing migration journal. Provision a fresh database first.",
        );
      if (initialized && !runtime.rowCount)
        throw new MigrationError("Missing runtime role. Check the target.");
      if (mode === "provision" && (initialized || runtime.rowCount))
        throw new MigrationError(
          "Database or runtime role already exists. Use db:migrate for subsequent updates.",
        );
      // Owner recovery must leave new tables alterable by the next automated release.
      const delegated =
        mode === "migrate" &&
        (
          await client.query("SELECT FROM pg_roles WHERE rolname=$1", [
            migrator,
          ])
        ).rowCount;
      if (delegated) await client.query(`SET LOCAL ROLE ${migrator}`);
      if (release || delegated) {
        const login = await client.query(
          `SELECT FROM pg_roles WHERE rolname=current_user AND rolname=$1
           AND NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls OR rolreplication)
           AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member=pg_roles.oid)`,
          [migrator],
        );
        if (!login.rowCount)
          throw new MigrationError("Unexpected migration privileges.");
      }
      await applyMigrations(tx, { migrationsFolder });
      await checkHistory(client, migrationsFolder, existing, true);
      if (delegated) await client.query("RESET ROLE");
      // Operator-only DDL. Keep existing logins and every unrelated grant intact.
      if (!runtime.rowCount) {
        await client.query("SELECT set_config('atlas.role_password',$1,true)", [
          password,
        ]);
        await client.query(`DO $$ BEGIN
          EXECUTE format('CREATE ROLE ${role} LOGIN PASSWORD %L',current_setting('atlas.role_password'));
        END $$`);
      }
      // pg's query_timeout is a caller deadline. Bound work on the server
      // itself, including when a pooled client disconnects. Allow for the
      // eight-second mail timeout inside an authentication transaction.
      if (!release) {
        await client.query(`ALTER ROLE ${role} SET statement_timeout = '8s'`);
        await client.query(`ALTER ROLE ${role} SET lock_timeout = '4s'`);
        await client.query(
          `ALTER ROLE ${role} SET idle_in_transaction_session_timeout = '15s'`,
        );
      }
      // Database-specific role settings supersede global role defaults.
      // Refuse conflicting overrides rather than changing them implicitly.
      const overrides = await client.query(
        `SELECT FROM pg_db_role_setting s, unnest(s.setconfig) AS setting
        WHERE s.setdatabase = (SELECT oid FROM pg_database WHERE datname=current_database())
          AND s.setrole = (SELECT oid FROM pg_roles WHERE rolname=$1)
          AND split_part(setting, '=', 1) IN ('statement_timeout','lock_timeout','idle_in_transaction_session_timeout')
          AND setting NOT IN ('statement_timeout=8s','lock_timeout=4s','idle_in_transaction_session_timeout=15s')`,
        [role],
      );
      if (overrides.rowCount)
        throw new MigrationError(
          "Review database-specific runtime timeout overrides.",
        );
      if (!initialized)
        await client.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
      // Only grant on tables introduced by these migrations. Existing tables
      // must pass the same checks without silently repairing drift.
      const current = await applicationTables(client);
      for (const { table, grants, updateColumns } of tablePolicies) {
        const permissions: string[] = [...grants];
        for (const column of updateColumns)
          permissions.push(`UPDATE ("${column}")`);
        if (!existing.has(table) && current.has(table))
          await client.query(
            `GRANT ${permissions.join(", ")} ON TABLE public."${table}" TO ${role}`,
          );
      }
      if (!(await databaseReady(client, role)))
        throw new MigrationError(
          "Unexpected runtime permissions or schema. Review the application role grants and tables.",
        );
    });
    console.error("Drizzle migrations and account permissions are up to date.");
    if (mode !== "provision") return;
    url.username = role;
    url.password = password;
    url.hostname = url.hostname.replace(".", "-pooler.");
    process.stdout.write(url.href);
  } finally {
    await client.end();
  }
}

try {
  await migrate();
} catch (error) {
  // Avoid printing connection strings, SQL or database errors with embedded credentials.
  const cause = error instanceof Error && error.cause ? error.cause : error;
  const code =
    cause instanceof Error && "code" in cause ? String(cause.code) : "";
  console.error(
    error instanceof MigrationError
      ? error.message
      : "Database setup failed. Check the owner URL, connection, permissions and schema." +
          (/^[0-9A-Z]{5}$/.test(code) ? " SQLSTATE " + code : ""),
  );
  process.exitCode = 1;
}
