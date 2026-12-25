import type { Client } from "pg";

import { durableTables } from "../app/table-policy.server.ts";

// Called inside the operator's transaction. A missing durable table or an
// unexpected privilege must abort the grant, including when refreshing a reader.
export async function grantBackupAccess(client: Client, reader: string) {
  if (!/^immune_routes_backup_(cloud_)?(staging|production)$/.test(reader))
    throw new Error("Unexpected backup role");
  const relations = durableTables.map((table) => `public."${table}"`);
  await client.query(`GRANT SELECT ON ${relations.join(", ")} TO ${reader}`);
  const result = await client.query<{ valid: boolean }>(
    `SELECT rolcanlogin AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls OR rolreplication OR rolinherit)
      AND has_schema_privilege(r.oid,'public','USAGE')
      AND NOT has_schema_privilege(r.oid,'public','CREATE')
      AND NOT has_schema_privilege(r.oid,'drizzle','USAGE')
      AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member=r.oid)
      AND NOT EXISTS (
        SELECT FROM pg_class c
        WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p','v','m','f') AND (
          has_table_privilege(r.oid, c.oid, 'DELETE,TRUNCATE,TRIGGER,MAINTAIN')
          OR has_any_column_privilege(r.oid, c.oid, 'INSERT,UPDATE,REFERENCES,SELECT WITH GRANT OPTION')
          OR CASE WHEN c.relname = ANY($2::name[])
              THEN NOT has_table_privilege(r.oid, c.oid, 'SELECT')
              ELSE has_any_column_privilege(r.oid, c.oid, 'SELECT') END
        )
      ) AS valid FROM pg_roles r WHERE rolname=$1`,
    [reader, durableTables],
  );
  if (!result.rows[0]?.valid) throw new Error("Unexpected backup permissions");
}
