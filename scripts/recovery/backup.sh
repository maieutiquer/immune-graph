#!/bin/bash
# Installed outside the checkout. No GitHub secrets or live database writes.
set -euo pipefail
umask 077
export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
root=$(cd "$(dirname "$0")" && pwd -P)
target=${1:-}
case "$target" in staging|production) ;; *) exit 2 ;; esac
dir="$root/$target"
mode=${2:-daily}

# The installed script has no checkout. test:recovery compares this ordered
# selection with the schema policy used to provision the backup reader.
durable=(user account passkey)

# Report a persistent failure at most once per day per environment. A fresh
# receipt alone is insufficient if it still refers to an old archive.
warn_if_stale() {
  local latest="" f now last=0 notified=0
  for f in "$dir"/????-??-??.dump.age; do
    if [[ -s "$f" ]]; then latest=$f; fi
  done
  if [[ -f "$dir/icloud.enabled" ]]; then
    local uploaded=""
    if [[ -s "$dir/icloud.verified" ]]; then read -r uploaded < "$dir/icloud.verified"; fi
    if [[ "$uploaded" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}\.dump\.age$ ]]; then
      latest="$dir/$uploaded"
    else
      latest=""
    fi
  fi
  now=$(date +%s)
  if [[ -s "$latest" ]]; then last=$(stat -f %m "$latest"); fi
  if [[ -e "$dir/.notified" ]]; then notified=$(stat -f %m "$dir/.notified"); fi
  if (( now - last >= 129600 && now - notified >= 86400 )); then
    echo "No recent verified $target backup. Check Docker, iCloud and schedule.log." >&2
    /usr/bin/osascript -e "display notification \"Check Docker, iCloud and the recovery log.\" with title \"Immune Routes $target backup overdue\"" &&
      touch "$dir/.notified"
  fi
}

if [[ "$mode" == daily ]]; then trap 'warn_if_stale || true' EXIT; fi
image=$(cat "$root/postgres.image")
[[ "$image" =~ ^postgres:19-alpine@sha256:[a-f0-9]{64}$ ]] || exit 1
key="$dir/identity.txt"
today=$(date -u +%F)
archive="$dir/$today.dump.age"
pending="$dir/unverified.dump.age"
scratch=
db=
cleanup() {
  local status=$?
  if [[ -n "$db" ]]; then docker rm -f "$db" >/dev/null 2>&1 || true; fi
  if [[ -n "$scratch" ]]; then rm -f "$scratch"; fi
  if [[ "$mode" == daily && "$status" != 0 ]]; then warn_if_stale || true; fi
}
trap cleanup EXIT
decrypt() { "$root/age" -d -i "$key" "$1"; }
sync_icloud() {
  if [[ -f "$dir/icloud.enabled" ]]; then
    "$root/icloud" "$target" "$@"
    printf '%s\n' "${archive##*/}" > "$dir/.icloud.verified.new"
    mv -f "$dir/.icloud.verified.new" "$dir/icloud.verified"
  fi
}

# Never connect a restore test to a network, reuse a volume or output account rows.
drill() {
  local version
  db=$(docker run -d --rm --network none --log-driver none --read-only \
    --security-opt no-new-privileges --tmpfs /var/lib/postgresql:rw,nosuid,size=384m \
    --tmpfs /var/run/postgresql --tmpfs /tmp -e POSTGRES_HOST_AUTH_METHOD=trust "$image")
  for ((i=0;i<60;i++)); do
    if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
    sleep 1
  done
  version=$(docker exec "$db" psql -XAt -U postgres -c 'SHOW server_version_num')
  [[ "$version" =~ ^19[0-9]{4}$ ]] || { echo "Expected PostgreSQL 19 restore target." >&2; exit 1; }
  # Install the empty migrated schema, including the real journal, FKs and grants.
  docker exec "$db" psql -X -U postgres -v ON_ERROR_STOP=1 -c \
    'CREATE ROLE immune_routes_app LOGIN' >/dev/null
  docker exec -i "$db" pg_restore -U postgres -d postgres --single-transaction \
    --no-owner < "$root/template.dump"
  [[ $(docker exec "$db" psql -XAt -U postgres -c \
    'SELECT EXISTS (SELECT FROM drizzle.__drizzle_migrations)') == t ]] || exit 1

  # Legacy full dumps can put account before user. Select only table data in
  # dependency order, keeping the plaintext and the list inside disposable tmpfs.
  decrypt "$1" | docker exec -i "$db" sh -ec 'umask 077; cat > /tmp/accounts.dump'
  docker exec -i "$db" sh -es -- "${1##*/}" "${durable[*]}" <<'RESTORE'
cd /tmp
pg_restore --list accounts.dump > contents
awk -v name="$1" -v ordered="$2" '
  $4 == "TABLE" && $5 == "DATA" && $6 == "public" { data[$7] = $0 }
  END {
    count = split(ordered, tables, " ")
    for (i = 1; i <= count; i++) {
      table = tables[i]
      if (data[table]) print data[table]
      else if (table != "passkey" || name != "pre-migration.dump.age") exit 1
    }
  }' contents > tables || { echo "Missing account table data." >&2; exit 1; }
pg_restore -U immune_routes_app -d postgres --single-transaction --data-only \
  --no-owner --no-acl --use-list=tables accounts.dump 2>/dev/null ||
  { echo "Account restore failed. Check data and constraints." >&2; exit 1; }
psql -X -U immune_routes_app -d postgres -v ON_ERROR_STOP=1 -c '
  SELECT id, "savedPlace" FROM public."user" LIMIT 0;
  SELECT "userId" FROM public.account LIMIT 0;
  SELECT "userId", "credentialID", counter FROM public.passkey LIMIT 0;
  SELECT id FROM public.session LIMIT 0;
  SELECT id FROM public.verification LIMIT 0;
  SELECT id FROM public."rateLimit" LIMIT 0;' >/dev/null
RESTORE
  echo "$today $target restore verified on PostgreSQL 19"
}

case "$mode" in
  verify) drill "${3:?archive required}"; exit ;;
  daily)
    # Retry a pending upload even when today's verified dump already exists.
    if [[ -s "$archive" ]]; then sync_icloud; exit 0; fi
    ;;
  refresh) ;;
  *) exit 2 ;;
esac
docker info >/dev/null 2>&1 || { echo "Docker unavailable. Will retry." >&2; exit 1; }
export_accounts() {
  local table size_sql="SELECT 0" filters=()
  for table in "${durable[@]}"; do
    size_sql+=" + pg_table_size('public.\"$table\"')"
    filters+=("--table=public.\"$table\"")
  done
  scratch=$(mktemp "$dir/.partial.XXXXXXXX")
  recipient=$("$root/age-keygen" -y "$key")
  # Stream credentials on stdin, never through docker inspect, arguments or disk.
  # Restrict the export to durable account state. Sessions, challenges and rate limits expire.
  decrypt "$dir/reader.age" |
    docker run --rm -i --read-only --cap-drop ALL --security-opt no-new-privileges \
      --user postgres --log-driver none --tmpfs /tmp:rw,noexec,nosuid,size=32m "$image" \
      sh -ec '
        read -r PGHOST; read -r PGDATABASE; read -r PGUSER; read -r PGPASSWORD
        export PGHOST PGDATABASE PGUSER PGPASSWORD PGSSLMODE=verify-full PGSSLROOTCERT=system
        export PGCHANNELBINDING=require PGCONNECT_TIMEOUT=15 PGOPTIONS="-c statement_timeout=90000"
        case "$PGHOST" in *.neon.tech) ;; *) exit 1 ;; esac
        version=$(psql -XAt -w -v ON_ERROR_STOP=1 -c "SHOW server_version_num" 2>/dev/null) ||
          { echo "Backup source check failed." >&2; exit 1; }
        case "$version" in
          19[0-9][0-9][0-9][0-9]) ;;
          *) echo "Expected PostgreSQL 19 backup source." >&2; exit 1 ;;
        esac
        # Keep daily exports comfortably within the free network allowance.
        size=$(psql -XAt -w -v ON_ERROR_STOP=1 -c "$1" 2>/dev/null)
        [ "$size" -le 67108864 ] || { echo "Account tables over 64 MiB. Review transfer budget." >&2; exit 1; }
        [ "$size" -lt 50331648 ] || echo "Account tables at 48 MiB or more. Review the 64 MiB export limit." >&2
        shift
        pg_dump --no-password --format=custom --data-only --no-owner --no-privileges --strict-names --quote-all-identifiers \
          "$@" 2>/dev/null ||
          { echo "Account export failed." >&2; exit 1; }
      ' export "$size_sql" "${filters[@]}" |
    "$root/age" -r "$recipient" > "$scratch"
  mv "$scratch" "$pending"
  scratch=
}
# A completed export survives a drill failure in a single quarantined slot.
# Recheck it without repeating network transfers during hourly retries.
if [[ "$mode" == refresh || ! -s "$pending" || $(date -u -r "$pending" +%F) != "$today" ]]; then
  export_accounts
fi
digest=$(shasum -a 256 < "$pending")
drill "$pending"
mv "$pending" "$archive"
# Retain seven successfully tested daily exports. Never prune after a failed drill.
daily=("$dir"/????-??-??.dump.age)
for ((i=0;i<${#daily[@]}-7;i++)); do rm -f "${daily[i]}"; done
if [[ "$mode" == refresh ]]; then
  sync_icloud "${archive##*/}" "${digest%% *}"
else
  sync_icloud
fi
