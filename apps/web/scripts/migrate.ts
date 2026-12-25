import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as applyMigrations } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

// These operator messages never contain SQL, connection strings or role secrets.
class MigrationError extends Error {}

async function checkHistory(client: Client, folder: string) {
  const local = readMigrationFiles({ migrationsFolder: folder });
  if (!local.length)
    throw new MigrationError("Missing Drizzle migration files.");
  const ledger = await client.query(
    "SELECT to_regclass('drizzle.__drizzle_migrations') AS journal",
  );
  if (!ledger.rows[0].journal) {
    // Refuse to adopt untracked application tables or infer a baseline.
    const existing = await client.query(
      "SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename = ANY($1) LIMIT 1",
      [["user", "session", "account", "verification", "rateLimit", "passkey"]],
    );
    if (existing.rowCount)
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
    history.rows.some(
      ({ name, hash, created_at }, i) =>
        local[i]?.name !== name ||
        local[i].hash !== hash ||
        local[i].folderMillis !== Number(created_at),
    )
  )
    throw new MigrationError(
      "Migration history differs. Check the target and restore the original migrations.",
    );
  return true;
}

async function checkGrants(client: Client, role: string) {
  const grants = await client.query(
    `
    SELECT has_schema_privilege($1::name, 'public', 'USAGE')
      AND NOT has_schema_privilege($1::name, 'public', 'CREATE')
      AND NOT has_schema_privilege($1::name, 'drizzle', 'USAGE')
      AND NOT EXISTS (
        SELECT 1 FROM pg_roles r WHERE r.rolname = $1 AND (
          r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolbypassrls
          OR EXISTS (SELECT 1 FROM pg_auth_members WHERE member = r.oid)
        )
      )
      AND has_column_privilege($1::name, 'public.passkey', 'counter', 'UPDATE')
      AND NOT has_column_privilege($1::name, 'public.passkey', 'publicKey', 'UPDATE')
      AND bool_and(has_table_privilege($1::name, relation, permission)) AS valid
    FROM unnest(ARRAY['public."user"', 'public.account', 'public.session',
      'public.verification', 'public."rateLimit"', 'public.passkey']) AS relation
    CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) AS permission
    WHERE relation <> 'public.passkey' OR permission <> 'UPDATE'`,
    [role],
  );
  if (!grants.rows[0].valid)
    throw new MigrationError(
      "Unexpected runtime permissions. Review the application role grants.",
    );
}

async function migrate() {
  const [, , mode, target] = process.argv;
  if (!["local", "migrate", "provision"].includes(mode))
    throw new Error("Invalid mode");
  const local = mode === "local";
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
    local ? (process.env.DATABASE_URL ?? "") : readFileSync(0, "utf8").trim(),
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
      url.hostname.split(".")[0].endsWith("-pooler") ||
      !url.password
    )
      throw new Error("Use a direct Neon owner URL");
    url.search = "?sslmode=verify-full&channel_binding=require";
  }
  if (!local && !["staging", "production"].includes(target))
    throw new Error("Expected staging or production");

  const client = new Client({
    connectionString: url.href,
    connectionTimeoutMillis: 15000,
    enableChannelBinding: !local,
  });
  const role = local ? "immune_graph_app" : "immune_graph_" + target;
  const password = local
    ? process.env.IG_APP_PASSWORD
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
        "SELECT pg_advisory_xact_lock(hashtext('immune-graph:migrate'))",
      );
      const runtime = await client.query(
        "SELECT 1 FROM pg_roles WHERE rolname=$1",
        [role],
      );
      const initialized = await checkHistory(client, migrationsFolder);
      if (mode === "migrate" && !initialized)
        throw new MigrationError(
          "Missing migration journal. Provision a fresh database first.",
        );
      if (initialized && !runtime.rowCount)
        throw new MigrationError("Missing runtime role. Check the target.");
      if (mode === "provision" && (initialized || runtime.rowCount))
        throw new MigrationError(
          "Database or runtime role already exists. Use db:migrate for subsequent updates.",
        );
      await applyMigrations(tx, { migrationsFolder });
      // Operator-only DDL. Keep existing logins and every unrelated grant intact.
      if (!runtime.rowCount) {
        await client.query("SELECT set_config('atlas.role_password',$1,true)", [
          password,
        ]);
        await client.query(`DO $$ BEGIN
          EXECUTE format('CREATE ROLE ${role} LOGIN PASSWORD %L',current_setting('atlas.role_password'));
        END $$`);
      }
      if (!initialized) {
        await client.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
        await client.query(
          `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."user", public.session, public.account, public.verification, public."rateLimit" TO ${role}`,
        );
        await client.query(
          `GRANT SELECT, INSERT, UPDATE (counter), DELETE ON TABLE public.passkey TO ${role}`,
        );
      }
      await checkGrants(client, role);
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
