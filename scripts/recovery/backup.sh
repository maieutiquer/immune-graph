#!/bin/bash
# Installed outside the checkout. No GitHub secrets, live database writes or cloud storage.
set -euo pipefail
umask 077
export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
root=$(cd "$(dirname "$0")" && pwd -P)
target=${1:-}
case "$target" in staging|production) ;; *) exit 2 ;; esac
dir="$root/$target"
image=$(cat "$root/postgres.image")
[[ "$image" =~ ^postgres:18-alpine@sha256:[a-f0-9]{64}$ ]]
key="$dir/identity.txt"
today=$(date -u +%F)
archive="$dir/$today.dump.age"
scratch=
db=
cleanup() {
  if [[ -n "$db" ]]; then docker rm -f "$db" >/dev/null 2>&1 || true; fi
  if [[ -n "$scratch" ]]; then rm -f "$scratch"; fi
}
trap cleanup EXIT
decrypt() { "$root/age" -d -i "$key" "$1"; }

# Never connect a restore test to a network, reuse a volume or output account rows.
drill() {
  db=$(docker run -d --rm --network none --log-driver none --read-only \
    --security-opt no-new-privileges --tmpfs /var/lib/postgresql:rw,nosuid,size=384m \
    --tmpfs /var/run/postgresql --tmpfs /tmp -e POSTGRES_HOST_AUTH_METHOD=trust "$image")
  for ((i=0;i<60;i++)); do
    if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
    sleep 1
  done
  decrypt "$1" | docker exec -i "$db" pg_restore -U postgres -d postgres \
    --exit-on-error --no-owner --no-acl --single-transaction 2>/dev/null
  docker exec "$db" psql -X -U postgres -v ON_ERROR_STOP=1 -c \
    'SELECT id, "savedPlace" FROM public."user" LIMIT 0;
     SELECT "userId" FROM public.account LIMIT 0;' >/dev/null
  if [[ "$2" == current ]]; then
    docker exec "$db" psql -X -U postgres -v ON_ERROR_STOP=1 -c \
      'SELECT "userId", "credentialID", counter FROM public.passkey LIMIT 0;' >/dev/null
  fi
  echo "$today $target restore verified"
}

case "${2:-daily}" in
  verify) drill "${3:?archive required}" current; exit ;;
  pre-migration) archive="$dir/pre-migration.dump.age"; schema=legacy ;;
  daily) schema=current ;;
  *) exit 2 ;;
esac
[[ ! -s "$archive" ]] || exit 0
docker info >/dev/null 2>&1 || { echo "Docker unavailable. Will retry." >&2; exit 1; }
scratch=$(mktemp "$dir/.partial.XXXXXXXX")
recipient=$("$root/age-keygen" -y "$key")
# Stream credentials on stdin, never through docker inspect, arguments or disk.
# Restrict the export to durable account state. Sessions, challenges and counters expire.
decrypt "$dir/reader.age" |
  docker run --rm -i --read-only --cap-drop ALL --security-opt no-new-privileges \
    --user postgres --log-driver none --tmpfs /tmp:rw,noexec,nosuid,size=32m "$image" \
    sh -ec '
      read -r PGHOST; read -r PGDATABASE; read -r PGUSER; read -r PGPASSWORD
      export PGHOST PGDATABASE PGUSER PGPASSWORD PGSSLMODE=verify-full PGSSLROOTCERT=system
      export PGCHANNELBINDING=require PGCONNECT_TIMEOUT=15 PGOPTIONS="-c statement_timeout=90000"
      case "$PGHOST" in *.neon.tech) ;; *) exit 1 ;; esac
      # Keep daily exports comfortably within the free network allowance.
      size=$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT pg_database_size(current_database())")
      [ "$size" -le 67108864 ] || { echo "Database over 64 MiB. Review transfer budget." >&2; exit 1; }
      schema="$1"
      set -- --table=public.user --table=public.account
      if [ "$schema" = current ]; then set -- "$@" --table=public.passkey; fi
      exec pg_dump --no-password --format=custom --no-owner --no-privileges --strict-names "$@"
    ' backup "$schema" |
  "$root/age" -r "$recipient" > "$scratch"
drill "$scratch" "$schema"
mv "$scratch" "$archive"
scratch=
# Retain seven successfully tested daily exports. Never prune after a failed drill.
daily=("$dir"/????-??-??.dump.age)
for ((i=0;i<${#daily[@]}-7;i++)); do rm -f "${daily[i]}"; done
