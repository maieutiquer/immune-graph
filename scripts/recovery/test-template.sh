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

# The installed backup has no Node dependency. Keep its only table list in
# lockstep with the TypeScript policy and exercise the real offline drill.
order=$(node --input-type=module -e '
  import { durableTables } from "./apps/web/app/table-policy.server.ts";
  console.log(durableTables.join(" "));
')
grep -Fxq "durable=($order)" scripts/recovery/backup.sh || {
  echo "Update the backup selection and restore order to match the table policy" >&2
  exit 1
}
cp scripts/recovery/backup.sh "$work/"
printf '%s\n' "$image" > "$work/postgres.image"
# Only synthetic rows enter this test. Simulate age decryption by streaming
# the unencrypted fixture on stdin to the isolated restore container.
cat > "$work/age" <<'STUB'
#!/bin/sh
cat "$4"
STUB
chmod +x "$work/age"
docker exec -i "$db" psql -X -U immune_routes_app -d postgres -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO "user" (id,name,email,"emailVerified") VALUES ('u','Test','test@example.org',true);
INSERT INTO account (id,"accountId","providerId","userId","updatedAt") VALUES ('a','u','test','u',now());
INSERT INTO passkey (id,"userId","publicKey","credentialID",counter,"deviceType","backedUp")
  VALUES ('k','u','test','test',1,'singleDevice',false);
SQL
read -r -a durable <<< "$order"
filters=()
for table in "${durable[@]}"; do filters+=("--table=public.\"$table\""); done
docker exec "$db" pg_dump -U postgres -d postgres --format=custom --data-only \
  --strict-names --quote-all-identifiers "${filters[@]}" > "$work/current.dump"
bash "$work/backup.sh" staging verify "$work/current.dump"
docker exec "$db" pg_dump -U postgres -d postgres --format=custom --data-only \
  --table=public.user --table=public.account > "$work/pre-migration.dump.age"
bash "$work/backup.sh" staging verify "$work/pre-migration.dump.age"
mv "$work/pre-migration.dump.age" "$work/missing.dump"
if bash "$work/backup.sh" staging verify "$work/missing.dump" 2> "$work/error"; then
  echo "Accepted an incomplete backup" >&2
  exit 1
fi
grep -Fq "Missing account table data" "$work/error"
