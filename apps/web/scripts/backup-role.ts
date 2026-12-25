// Operator only. Read a direct owner URL on stdin and emit only encrypted login data.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { text } from "node:stream/consumers";

import { Client } from "pg";

import { grantBackupAccess } from "./backup-grants.ts";

async function provision() {
  const [, , target = "", recipient = "", mode = "", dir = ""] = process.argv;
  const cloud = mode === "cloud" || mode === "grant-cloud";
  if (
    !["staging", "production"].includes(target) ||
    !/^age1[a-z0-9]+$/.test(recipient) ||
    !["create", "grant", "retarget", "cloud", "grant-cloud"].includes(mode) ||
    process.stdin.isTTY ||
    process.stdout.isTTY
  )
    throw new Error("Invalid operator invocation");

  const [input = "", expectedHost, extra] = (await text(process.stdin))
    .trim()
    .split(/\r?\n/);
  const url = new URL(input);
  if (
    extra !== undefined ||
    (mode === "retarget" || cloud
      ? expectedHost !== url.hostname
      : expectedHost !== undefined)
  )
    throw new Error("Check expected replacement endpoint");
  if (mode === "grant" || mode === "retarget") {
    const [active, database, role] = execFileSync(
      join(dir, "../age"),
      ["-d", "-i", join(dir, "identity.txt"), join(dir, "reader.age")],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).split("\n");
    if (
      !active ||
      database !== "neondb" ||
      role !== "immune_routes_backup_" + target ||
      (mode === "grant") !== (active === url.hostname)
    )
      throw new Error("Check installed reader and target");
  }
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname.endsWith(".neon.tech") ||
    url.hostname.split(".")[0]?.endsWith("-pooler") ||
    !url.password ||
    url.pathname !== "/neondb"
  )
    throw new Error("Check direct owner connection");
  url.search = "?sslmode=verify-full&channel_binding=require";
  let sealed: Buffer | undefined;
  const client = new Client({
    connectionString: url.href,
    enableChannelBinding: true,
    connectionTimeoutMillis: 15000,
  });
  const reader = cloud
    ? "immune_routes_backup_cloud_" + target
    : "immune_routes_backup_" + target;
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
    if (mode !== "grant" && mode !== "grant-cloud") {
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
      sealed = execFileSync(
        mode === "create" || mode === "cloud" ? "age" : join(dir, "../age"),
        ["-r", recipient],
        {
          input: [url.hostname, "neondb", reader, password, ""].join("\n"),
          stdio: ["pipe", "pipe", "ignore"],
        },
      );
    }
    await grantBackupAccess(client, reader);
    await client.query("COMMIT");
    if (sealed) process.stdout.write(sealed);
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
