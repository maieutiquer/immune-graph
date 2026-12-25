#!/bin/bash
# Exercise the installer input without reading or updating operator state.
set -euo pipefail
umask 077
image=$(IR_POSTGRES_PASSWORD=unused docker compose -f compose.yaml config --images db)
[[ "$image" =~ ^postgres:19-alpine@sha256:[a-f0-9]{64}$ ]]
work=$(mktemp -d)
db=
cleanup() {
  if [[ -n "$db" ]]; then docker rm -f "$db" >/dev/null; fi
  rm -rf "$work"
}
trap cleanup EXIT

# Disposable mode needs no Git metadata or development credentials. Fail
# before Compose if the generator accidentally selects a developer database.
cp compose.yaml "$work/"
ln -s "$PWD/apps" "$work/apps"
generator="$PWD/scripts/recovery/template.mjs"
(cd "$work" && GIT_DIR=missing node "$generator" "$image" </dev/null > template.dump)
test ! -e "$work/.env.postgres"
leftovers=$(docker ps -aq --filter "label=com.docker.compose.project.working_dir=$(cd "$work" && pwd -P)")
[[ -z "$leftovers" ]] || { echo "Template generator left a container behind" >&2; exit 1; }

# Match the offline drill's empty target and restricted application login.
db=$(docker run -d --rm --network none --log-driver none --read-only \
  --security-opt no-new-privileges --tmpfs /var/lib/postgresql:rw,nosuid,size=384m \
  --tmpfs /var/run/postgresql --tmpfs /tmp -e POSTGRES_HOST_AUTH_METHOD=trust "$image")
for ((i=0;i<60;i++)); do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
docker exec "$db" psql -X -U postgres -v ON_ERROR_STOP=1 -c 'CREATE ROLE immune_routes_app LOGIN'
docker exec -i "$db" pg_restore -U postgres -d postgres --single-transaction \
  --no-owner < "$work/template.dump"

journal=$(docker exec "$db" psql -XAt -U postgres -c 'SELECT name FROM drizzle.__drizzle_migrations ORDER BY id')
expected=$(for path in apps/web/drizzle/*/migration.sql; do basename "$(dirname "$path")"; done)
[[ -n "$journal" && "$journal" == "$expected" ]] || { echo "Unexpected migration history" >&2; exit 1; }

docker exec -i "$db" psql -X -U immune_routes_app -d postgres -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF EXISTS (SELECT FROM public."user") OR EXISTS (SELECT FROM public.account)
    OR EXISTS (SELECT FROM public.passkey) OR EXISTS (SELECT FROM public.session)
    OR EXISTS (SELECT FROM public.verification) OR EXISTS (SELECT FROM public."rateLimit")
  THEN RAISE EXCEPTION 'Expected an empty recovery template'; END IF;
  IF NOT has_column_privilege('public.passkey', 'counter', 'UPDATE')
    OR has_column_privilege('public.passkey', 'publicKey', 'UPDATE')
    OR NOT has_table_privilege('public.account', 'INSERT')
    OR NOT has_table_privilege('public."user"', 'UPDATE')
    OR NOT has_table_privilege('public.session', 'DELETE')
    OR has_schema_privilege('drizzle', 'USAGE')
  THEN RAISE EXCEPTION 'Unexpected application grants'; END IF;
END $$;
SQL
