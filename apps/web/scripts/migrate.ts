import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as applyMigrations } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

import { checkHistory, HistoryError } from "./baseline.ts";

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
    const db = drizzle({ client, paramsInErrors: false });
    const migrationsFolder = fileURLToPath(
      new URL("../drizzle/", import.meta.url),
    );
    await db.transaction(async (tx) => {
      // Serialize baseline adoption, migration journal and grants as a unit.
      await client.query("SET LOCAL lock_timeout = '10s'");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('immune-graph:migrate'))",
      );
      const runtime = await client.query(
        "SELECT 1 FROM pg_roles WHERE rolname=$1",
        [role],
      );
      if (mode === "migrate" && !runtime.rowCount)
        throw new Error("Missing runtime role");
      const { addPasskeys } = await checkHistory(
        client,
        migrationsFolder,
        mode === "migrate",
      );
      await applyMigrations(tx, { migrationsFolder });
      // Operator-only DDL. Keep existing logins and every unrelated grant intact.
      if (mode === "provision" || (local && !runtime.rowCount)) {
        await client.query("SELECT set_config('atlas.role_password',$1,true)", [
          password,
        ]);
        await client.query(`DO $$ BEGIN
          EXECUTE format('CREATE ROLE ${role} LOGIN PASSWORD %L',current_setting('atlas.role_password'));
        END $$`);
      }
      if (mode !== "migrate") {
        await client.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
        await client.query(
          `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."user", public.session, public.account, public.verification, public."rateLimit" TO ${role}`,
        );
      }
      if (mode !== "migrate" || addPasskeys)
        await client.query(
          `GRANT SELECT, INSERT, UPDATE (counter), DELETE ON TABLE public.passkey TO ${role}`,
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
  const duplicate =
    error instanceof Error && "code" in error && error.code === "42710";
  console.error(
    error instanceof HistoryError
      ? error.message
      : duplicate
        ? "Runtime role already exists. Use db:migrate for subsequent updates."
        : "Database setup failed. Check the owner URL, connection, permissions and schema.",
  );
  process.exitCode = 1;
}
