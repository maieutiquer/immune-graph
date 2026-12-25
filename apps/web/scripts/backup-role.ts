// Operator only. Read a direct owner URL on stdin and emit only encrypted login data.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

import { Client } from "pg";

async function provision() {
  const [, , target, recipient, mode] = process.argv;
  if (
    !["staging", "production"].includes(target) ||
    !/^age1[a-z0-9]+$/.test(recipient) ||
    !["create", "grant-passkeys"].includes(mode) ||
    process.stdin.isTTY ||
    process.stdout.isTTY
  )
    throw new Error("Invalid operator invocation");

  const url = new URL(readFileSync(0, "utf8").trim());
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname.endsWith(".neon.tech") ||
    url.hostname.split(".")[0].endsWith("-pooler") ||
    !url.password ||
    url.pathname !== "/neondb"
  )
    throw new Error("Check direct owner connection");
  url.search = "?sslmode=verify-full&channel_binding=require";
  const client = new Client({
    connectionString: url.href,
    enableChannelBinding: true,
    connectionTimeoutMillis: 15000,
  });
  const reader = "immune_routes_backup_" + target;
  try {
    await client.connect();
    await client.query("BEGIN");
    if (
      !(
        await client.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [
          "immune_routes_" + target,
        ])
      ).rowCount
    )
      throw new Error("Environment mismatch");
    if (mode === "create") {
      const password = randomBytes(32).toString("hex");
      await client.query("SELECT set_config('atlas.reader_password',$1,true)", [
        password,
      ]);
      await client.query(`DO $$ BEGIN
        EXECUTE format('CREATE ROLE ${reader} LOGIN NOINHERIT CONNECTION LIMIT 2 PASSWORD %L',
          current_setting('atlas.reader_password'));
      END $$`);
      await client.query(
        `ALTER ROLE ${reader} SET default_transaction_read_only = on`,
      );
      await client.query(`GRANT USAGE ON SCHEMA public TO ${reader}`);
      await client.query(
        `GRANT SELECT ON public."user", public.account TO ${reader}`,
      );
      const sealed = execFileSync("age", ["-r", recipient], {
        input: [url.hostname, "neondb", reader, password, ""].join("\n"),
        stdio: ["pipe", "pipe", "ignore"],
      });
      process.stdout.write(sealed);
    }
    const passkeys = await client.query(
      "SELECT to_regclass('public.passkey') IS NOT NULL AS ready",
    );
    if (passkeys.rows[0].ready)
      await client.query(`GRANT SELECT ON public.passkey TO ${reader}`);
    else if (mode === "grant-passkeys")
      throw new Error("Migrate before granting access");
    const unsafe = await client.query(
      `
      SELECT 1 FROM pg_roles WHERE rolname=$1 AND (
        rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls OR rolinherit
        OR has_schema_privilege($1::name,'public','CREATE')
        OR EXISTS (SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid)
        OR EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p','v','m') AND (
          has_table_privilege($1::name, c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE')
          OR (c.relname NOT IN ('user','account','passkey')
              AND has_table_privilege($1::name, c.oid, 'SELECT'))
        ))
      )`,
      [reader],
    );
    if (unsafe.rowCount) throw new Error("Excessive privileges");
    await client.query("COMMIT");
  } finally {
    await client.end();
  }
}

try {
  await provision();
} catch (error) {
  const code =
    error instanceof Error && "code" in error ? String(error.code) : "";
  console.error(
    "Backup role provisioning failed.",
    /^[A-Z0-9]{5}$/.test(code) ? code : "",
  );
  process.exitCode = 1;
}
