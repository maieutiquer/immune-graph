#!/bin/sh
# Runs inside the pinned Postgres image. Keep the four-line reader on stdin.
set -eu
read -r PGHOST; read -r PGDATABASE; read -r PGUSER; read -r PGPASSWORD
export PGHOST PGDATABASE PGUSER PGPASSWORD PGSSLMODE=verify-full PGSSLROOTCERT=system
export PGCHANNELBINDING=require PGCONNECT_TIMEOUT=15 PGOPTIONS="-c statement_timeout=90000"
case "$PGHOST" in *.neon.tech) ;; *) exit 1 ;; esac
case "$1" in staging|production) ;; *) exit 1 ;; esac
reader="immune_routes_backup_$1"
if [ "${2:-}" = cloud ]; then reader="immune_routes_backup_cloud_$1"; fi
[ "$PGDATABASE" = neondb ] && [ "$PGUSER" = "$reader" ] || exit 1

query() { psql -XAt -w -v ON_ERROR_STOP=1 -c "$1" 2>/dev/null; }
version=$(query "SHOW server_version_num") || { echo "Backup source check failed." >&2; exit 1; }
case "$version" in
  19[0-9][0-9][0-9][0-9]) ;;
  *) echo "Expected PostgreSQL 19 backup source." >&2; exit 1 ;;
esac
# Fail closed on new or dropped tables even if the old reader lacks their grants.
tables=$(query "SELECT string_agg(tablename, ' ' ORDER BY tablename COLLATE \"C\")
  FROM pg_catalog.pg_tables WHERE schemaname='public'")
[ "$tables" = "account passkey rateLimit session user verification" ] ||
  { echo "Unexpected table inventory. Review backup policy and refresh tools." >&2; exit 1; }
durable="user account passkey"
size_sql="SELECT 0"
set --
for table in $durable; do
  size_sql="$size_sql + pg_table_size('public.\"$table\"')"
  set -- "$@" "--table=public.\"$table\""
done
size=$(query "$size_sql")
[ "$size" -le 67108864 ] || { echo "Account tables over 64 MiB. Review transfer budget." >&2; exit 1; }
[ "$size" -lt 50331648 ] || echo "Account tables at 48 MiB or more. Review the 64 MiB export limit." >&2
pg_dump --no-password --format=custom --data-only --no-owner --no-privileges --strict-names \
  --quote-all-identifiers "$@" 2>/dev/null || { echo "Account export failed." >&2; exit 1; }
