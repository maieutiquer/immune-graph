import { getColumns, getTableName } from "drizzle-orm";
import type { Client, Pool } from "pg";

import * as schema from "./schema.server.ts";
import { tablePolicies } from "./table-policy.server.ts";

const requiredGrants = JSON.stringify(tablePolicies);

const requiredColumns = JSON.stringify(
  Object.values(schema).flatMap((table) =>
    Object.values<{ name: string; getSQLType(): string }>(
      getColumns(table),
    ).map((column) => ({
      tbl: getTableName(table),
      col: column.name,
      typ: column.getSQLType(),
    })),
  ),
);

// Migrations check the target role as the owner. Readiness checks the connected
// role without reading account data or making any test writes.
export async function databaseReady(client: Client | Pool, role?: string) {
  const result = await client.query<{ valid: boolean }>(
    `
    SELECT current_setting('server_version_num')::integer / 10000 = 19
      -- The owner verifies the target login's defaults, not its own session.
      -- Runtime probes also reject pooled backends that still use old settings.
      AND r.rolconfig @> ARRAY[
        'statement_timeout=8s', 'lock_timeout=4s', 'idle_in_transaction_session_timeout=15s']
      AND ($1::name IS NOT NULL OR (
        current_setting('statement_timeout')::interval = interval '8 seconds'
        AND current_setting('lock_timeout')::interval = interval '4 seconds'
        AND current_setting('idle_in_transaction_session_timeout')::interval = interval '15 seconds'
      ))
      AND r.rolcanlogin AND NOT (r.rolsuper OR r.rolcreaterole OR r.rolcreatedb
        OR r.rolbypassrls OR r.rolreplication)
      AND NOT EXISTS (SELECT 1 FROM pg_auth_members WHERE member = r.oid)
      AND has_schema_privilege(r.oid, 'public', 'USAGE')
      AND NOT has_schema_privilege(r.oid, 'public', 'CREATE')
      AND NOT has_schema_privilege(r.oid, 'drizzle', 'USAGE')
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_to_recordset($2::jsonb) AS required(tbl name, col name, typ text)
        LEFT JOIN pg_class c ON c.relnamespace = 'public'::regnamespace AND c.relname = required.tbl
        LEFT JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = required.col AND NOT a.attisdropped
        WHERE a.attname IS NULL OR c.relkind <> 'r'
          OR format_type(a.atttypid, a.atttypmod) <> required.typ
      )
      -- Include grants inherited from PUBLIC and column-only grants even
      -- when the relation has never appeared in the application schema.
      AND NOT EXISTS (
        SELECT FROM pg_class c
        WHERE c.relnamespace = 'public'::regnamespace
          AND c.relkind IN ('r','p','v','m','f')
          AND NOT EXISTS (
            SELECT FROM jsonb_to_recordset($3::jsonb) AS p("table" name)
            WHERE p."table" = c.relname
          )
          AND (
            has_table_privilege(r.oid, c.oid, 'DELETE,TRUNCATE,TRIGGER,MAINTAIN')
            OR has_any_column_privilege(r.oid, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
          )
      )
      AND NOT EXISTS (
        SELECT 1
        FROM jsonb_to_recordset($3::jsonb) AS p("table" name, grants text[], "updateColumns" name[])
        JOIN pg_class c ON c.relnamespace = 'public'::regnamespace AND c.relname = p."table"
        WHERE has_table_privilege(r.oid, c.oid, 'TRUNCATE, TRIGGER, MAINTAIN, DELETE WITH GRANT OPTION')
          OR has_any_column_privilege(r.oid, c.oid, 'REFERENCES, SELECT WITH GRANT OPTION, INSERT WITH GRANT OPTION, UPDATE WITH GRANT OPTION')
          OR EXISTS (
            SELECT FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) AS perm
            WHERE has_table_privilege(r.oid, c.oid, perm) <> (perm = ANY(p.grants))
          )
          OR ('SELECT' <> ALL(p.grants) AND has_any_column_privilege(r.oid, c.oid, 'SELECT'))
          OR ('INSERT' <> ALL(p.grants) AND has_any_column_privilege(r.oid, c.oid, 'INSERT'))
          OR ('UPDATE' <> ALL(p.grants) AND EXISTS (
            SELECT FROM pg_attribute a
            WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
              AND has_column_privilege(r.oid, c.oid, a.attnum, 'UPDATE') <> (a.attname = ANY(p."updateColumns"))
          ))
      ) AS valid
    FROM pg_roles r WHERE r.rolname = COALESCE($1::name, current_user)`,
    [role, requiredColumns, requiredGrants],
  );
  return result.rows[0]?.valid === true;
}
