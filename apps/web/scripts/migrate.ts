import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

import { getMigrations } from "better-auth/db/migration";
import { Pool } from "pg";

import { authSchema, passkeyPlugin } from "../app/auth-config.server.ts";

async function migrate() {
  const [, , mode, target] = process.argv;
  if (!["local", "migrate", "provision"].includes(mode))
    throw new Error("Invalid mode");
  const local = mode === "local";
  if (
    !local &&
    (process.stdin.isTTY || (mode === "provision" && process.stdout.isTTY))
  ) {
    console.error("Use the hidden input and secret upload steps in HOSTING.md");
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

  const pool = new Pool({
    connectionString: url.href,
    max: 2,
    connectionTimeoutMillis: 15000,
    enableChannelBinding: !local,
  });
  try {
    const role = local ? "immune_graph_app" : "immune_graph_" + target;
    const grantPasskeys = `GRANT SELECT, INSERT, UPDATE (counter), DELETE ON TABLE public.passkey TO ${role}`;
    if (mode === "migrate") {
      const runtime = await pool.query(
        "SELECT 1 FROM pg_roles WHERE rolname=$1",
        [role],
      );
      if (!runtime.rowCount) throw new Error("Missing runtime role");
    }
    const plan = await getMigrations({
      ...authSchema,
      database: pool,
      plugins: [passkeyPlugin()],
    });
    if (plan.schemaProblems.length)
      throw new Error("Resolve schema problems before migrating");
    await plan.runMigrations();
    await pool.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS passkey_unique_credential ON public.passkey ("credentialID")',
    );
    if (mode === "migrate") await pool.query(grantPasskeys);
    console.error("Better Auth schema is up to date.");
    if (mode === "migrate") return;
    // The operator owns the schema. The web app gets DML only, never the owner's key.
    const password = local
      ? process.env.IG_APP_PASSWORD
      : randomBytes(32).toString("hex");
    if (!password || !/^[a-f0-9]{64}$/.test(password))
      throw new Error("Invalid generated password");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Never interpolate a password into SQL text or expose it in query logs.
      if (
        !local ||
        !(await client.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role]))
          .rowCount
      ) {
        await client.query("SELECT set_config('atlas.role_password',$1,true)", [
          password,
        ]);
        await client.query(`DO $$ BEGIN
          EXECUTE format('CREATE ROLE ${role} LOGIN PASSWORD %L',current_setting('atlas.role_password'));
        END $$`);
      }
      await client.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
      await client.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."user", public.session, public.account, public.verification, public."rateLimit" TO ${role}`,
      );
      await client.query(grantPasskeys);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    if (local) return;
    url.username = role;
    url.password = password;
    url.hostname = url.hostname.replace(".", "-pooler.");
    process.stdout.write(url.href);
  } finally {
    await pool.end();
  }
}

try {
  await migrate();
} catch (error) {
  // Avoid printing connection strings, SQL or database errors with embedded credentials.
  const duplicate =
    error instanceof Error && "code" in error && error.code === "42710";
  console.error(
    duplicate
      ? "Runtime role already exists. Use db:migrate for subsequent updates."
      : "Database setup failed. Check the owner URL, connection, permissions and schema.",
  );
  process.exitCode = 1;
}
