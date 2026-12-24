import { isDeepStrictEqual } from "node:util";

import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Client } from "pg";

// Only messages defined here are safe to show to the operator.
export class HistoryError extends Error {}

const tables = [
  "user",
  "session",
  "account",
  "verification",
  "rateLimit",
  "passkey",
];

// Compare catalog metadata only. Deparsing with each schema first on the
// search path keeps index and FK comparisons independent of catalog OIDs.
async function describe(client: Client) {
  const result = await client.query(
    `
    SELECT c.relname, c.relkind, c.relrowsecurity,
      ARRAY(SELECT ROW(a.attname, format_type(a.atttypid, a.atttypmod),
          a.attnotnull, pg_get_expr(d.adbin, d.adrelid), a.attgenerated, a.attidentity)
        FROM pg_attribute a LEFT JOIN pg_attrdef d
          ON d.adrelid = a.attrelid AND d.adnum = a.attnum
        WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
        ORDER BY a.attname)::text AS columns,
      ARRAY(SELECT conname || ':' || pg_get_constraintdef(oid) FROM pg_constraint
        WHERE conrelid = c.oid AND contype IN ('f','p','u','c') ORDER BY 1) AS constraints,
      ARRAY(SELECT replace(pg_get_indexdef(indexrelid), ' ON ' || current_schema() || '.', ' ON ')
        FROM pg_index
        WHERE indrelid = c.oid AND indisvalid ORDER BY 1) AS indexes
    FROM pg_class c WHERE c.relnamespace = current_schema()::regnamespace
      AND c.relname = ANY($1) ORDER BY c.relname
  `,
    [tables],
  );
  return result.rows;
}

export async function checkHistory(
  client: Client,
  migrationsFolder: string,
  upgrading: boolean,
) {
  const migrations = readMigrationFiles({ migrationsFolder });
  const baseline = migrations[0];
  if (baseline?.name !== "20261224233000_auth_baseline")
    throw new HistoryError(
      "Missing Drizzle baseline. Restore the original migrations.",
    );
  await client.query("SET LOCAL search_path = public");
  await client.query("SET LOCAL atlas.auth_baseline = 'empty'");
  const ledger = await client.query(
    "SELECT to_regclass('drizzle.__drizzle_migrations') AS journal",
  );
  if (ledger.rows[0].journal) {
    // Drizzle RC compares migration names. Reject edited SQL and missing history too.
    const history = await client.query(
      "SELECT name, hash FROM drizzle.__drizzle_migrations ORDER BY id",
    );
    if (
      !history.rowCount ||
      history.rows.some(
        ({ name, hash }, i) =>
          migrations[i]?.name !== name || migrations[i].hash !== hash,
      )
    )
      throw new HistoryError(
        "Migration history differs. Check the target and restore the original migrations.",
      );
    return { addPasskeys: false };
  }
  const current = await describe(client);
  if (!current.length) {
    if (upgrading)
      throw new HistoryError(
        "Missing account tables. Check the migration target.",
      );
    return { addPasskeys: true };
  }
  // Build a reference from the immutable first migration. The savepoint
  // removes all temporary DDL without touching application data or grants.
  await client.query("SAVEPOINT reference_schema");
  await client.query("CREATE SCHEMA ig_auth_reference");
  await client.query("SET LOCAL search_path = ig_auth_reference");
  for (const statement of baseline.sql) await client.query(statement);
  const reference = await describe(client);
  await client.query("ROLLBACK TO SAVEPOINT reference_schema");
  const complete = current.length === tables.length;
  const expected = complete
    ? reference
    : reference.filter((row) => row.relname !== "passkey");
  if (!isDeepStrictEqual(current, expected))
    throw new HistoryError(
      "Existing account schema differs from the baseline. Review schema drift before retrying.",
    );
  await client.query("SELECT set_config('atlas.auth_baseline',$1,true)", [
    complete ? "complete" : "core",
  ]);
  return { addPasskeys: !complete };
}
