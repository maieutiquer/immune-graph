#!/bin/bash
# Exercise the installer input without reading or updating operator state.
set -euo pipefail
umask 077
image=$(IR_POSTGRES_PASSWORD=unused docker compose -f compose.yaml config --images db)
[[ "$image" =~ ^postgres:19-alpine@sha256:[a-f0-9]{64}$ ]]
work=$(mktemp -d)
db=
job_image=
cleanup() {
  if [[ -n "$db" ]]; then docker rm -f "$db" >/dev/null; fi
  if [[ -n "$job_image" ]]; then docker image rm "$job_image" >/dev/null 2>&1 || true; fi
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
grep -Fxq "durable=\"$order\"" scripts/recovery/export.sh
inventory=$(node --input-type=module -e '
  import { tablePolicies } from "./apps/web/app/table-policy.server.ts";
  console.log(tablePolicies.map(({table})=>table).sort().join(" "));
')
grep -Fq "= \"$inventory\"" scripts/recovery/export.sh
cp scripts/recovery/{backup,export}.sh "$work/"
printf '%s\n' "$image" > "$work/postgres.image"
# Use authentic encryption and a disposable identity. Never access installed keys.
case "$(uname -sm)" in
  'Linux x86_64') platform=linux-amd64; sha=63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd ;;
  'Linux aarch64') platform=linux-arm64; sha=2d6f8a8c3eb30f365103993601a71fce71e57eeccf6a4c43c42192f899eab436 ;;
  'Darwin arm64') platform=darwin-arm64; sha=4df1e454ac5385da12332df159e74c1c834cd59aac80dc084d0dcac3a9ce4876 ;;
  *) echo "Unsupported recovery test platform" >&2; exit 1 ;;
esac
curl -fsSL --proto '=https' --max-time 60 \
  "https://github.com/FiloSottile/age/releases/download/v1.4.0/age-v1.4.0-$platform.tar.gz" > "$work/age.tar.gz"
(cd "$work"; echo "$sha  age.tar.gz" | shasum -a 256 -c -; tar -xzf age.tar.gz --strip-components=1 age/age age/age-keygen)
dir="$work/staging"
mkdir "$dir"
"$work/age-keygen" -o "$dir/identity.txt" 2>/dev/null
recipient=$("$work/age-keygen" -y "$dir/identity.txt")
seal() { "$work/age" -r "$recipient"; }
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
  --strict-names --quote-all-identifiers "${filters[@]}" | seal > "$work/current.dump"
bash "$work/backup.sh" staging verify "$work/current.dump"
docker exec "$db" pg_dump -U postgres -d postgres --format=custom --data-only \
  --table=public.user --table=public.account | seal > "$work/pre-migration.dump.age"
bash "$work/backup.sh" staging verify "$work/pre-migration.dump.age"
mv "$work/pre-migration.dump.age" "$work/missing.dump"
if bash "$work/backup.sh" staging verify "$work/missing.dump" 2> "$work/error"; then
  echo "Accepted an incomplete backup" >&2
  exit 1
fi
grep -Fq "Missing account table data" "$work/error"

# A same-day cutover must not reuse either the previous day's reader or the
# already-verified dump. Use a second database and a reader absent at first.
command docker exec "$db" createdb -U postgres -T postgres neondb
command docker exec -i "$db" psql -X -U postgres -d neondb -v ON_ERROR_STOP=1 <<'SQL'
CREATE ROLE immune_routes_backup_staging LOGIN NOINHERIT;
GRANT USAGE ON SCHEMA public TO immune_routes_backup_staging;
GRANT SELECT ON "user",account,passkey TO immune_routes_backup_staging;
UPDATE "user" SET name='Replacement';
CREATE TABLE unreviewed (id int);
SQL
# Use a private socket inside the isolated source instead of Neon. Only redirect
# docker's export invocation. All restore containers run unchanged.
sed -i.bak 's|\*\.neon\.tech|/var/run/postgresql|;s/PGCHANNELBINDING=require/PGCHANNELBINDING=disable/' "$work/export.sh"
export FIXTURE_DB="$db"
docker() {
  if [[ "$1 ${2:-} ${3:-}" = "run --rm -i" ]]; then
    while [[ "$1" != sh ]]; do shift; done
    command docker exec -i "$FIXTURE_DB" "$@"
  else
    command docker "$@"
  fi
}
export -f docker
date() { if [[ "$*" == "-u +%F" ]]; then echo "$FIXTURE_DAY"; else command date "$@"; fi; }
export -f date
export FIXTURE_DAY=2026-12-30
today=$(date -u +%F)
archive="$dir/$today.dump.age"
mkdir "$dir/before-cutover"
touch "$dir/icloud.enabled"
echo "$today.dump.age" > "$dir/icloud.verified"
cp "$work/current.dump" "$archive"
cp "$work/current.dump" "$dir/unverified.dump.age"
printf '%s\n' old.neon.tech neondb immune_routes_backup_staging test | seal > "$dir/reader.age"
ln "$dir/reader.age" "$archive" "$dir/before-cutover/"
printf '%s\n' /var/run/postgresql neondb immune_routes_backup_staging test | seal > "$dir/reader.pending"
cp "$dir/reader.pending" "$work/replacement"
printf '%s\n' '#!/bin/sh' 'exit 1' > "$work/icloud"
chmod +x "$work/icloud"
if bash "$work/backup.sh" staging retarget 2> "$work/error"; then exit 1; fi
grep -Fq 'Unexpected table inventory' "$work/error"
cmp "$archive" "$work/current.dump"
docker exec "$db" psql -X -U postgres -d neondb -c 'DROP TABLE unreviewed'
if bash "$work/backup.sh" staging retarget; then exit 1; fi
cmp "$dir/reader.age" "$dir/before-cutover/reader.age"
[[ ! -e "$dir/icloud.verified" ]]
if bash "$work/backup.sh" staging daily; then exit 1; fi
# Retry on the next UTC day. iCloud only accepts replacement of the latest
# dated file, so the prior day's bytes must finish uploading first.
export FIXTURE_DAY=2026-12-31
cat > "$work/icloud" <<'STUB'
#!/bin/bash
set -eu
cd "$(dirname "$0")/$1"
days=(????-??-??.dump.age)
[[ "$#" == 3 && "$2" == "${days[${#days[@]}-1]}" ]]
digest=$(shasum -a 256 < "$2")
[[ "$3" == "${digest%% *}" ]]
echo "$2" >> uploads
STUB
bash "$work/backup.sh" staging retarget
[[ $(< "$dir/uploads") == $'2026-12-30.dump.age\n2026-12-31.dump.age' ]]
cmp "$dir/reader.age" "$work/replacement"
cmp "$dir/before-cutover/$today.dump.age" "$work/current.dump"
[[ ! -e "$dir/reader.pending" && $(< "$dir/icloud.verified") = "$FIXTURE_DAY.dump.age" ]]
unset -f docker date

# Restore the selected rows, check the exact replacement marker, then rehearse
# post-snapshot deletions and revocations on an isolated whole-database restore.
docker exec -i "$db" psql -X -U postgres -v ON_ERROR_STOP=1 <<'SQL'
TRUNCATE "user" CASCADE;
ALTER ROLE immune_routes_app SET statement_timeout = '8s';
ALTER ROLE immune_routes_app SET lock_timeout = '4s';
ALTER ROLE immune_routes_app SET idle_in_transaction_session_timeout = '15s';
SQL
"$work/age" -d -i "$dir/identity.txt" "$archive" |
  docker exec -i "$db" pg_restore -U immune_routes_app -d postgres --data-only --single-transaction
{
  cat <<'SQL'
DO $$ BEGIN
  IF (SELECT count(*) FROM "user") <> 1
    OR (SELECT name FROM "user" WHERE id='u') IS DISTINCT FROM 'Replacement'
    OR (SELECT array_agg(id) FROM account) IS DISTINCT FROM ARRAY['a']
    OR (SELECT array_agg(id) FROM passkey) IS DISTINCT FROM ARRAY['k']
  THEN RAISE EXCEPTION 'Replacement fixture mismatch'; END IF;
END $$;
INSERT INTO "user" (id,name,email,"emailVerified") VALUES
  ('d','Delete','d@example.org',true), ('r','Reset','r@example.org',true);
INSERT INTO account (id,"accountId","providerId","userId",password,"updatedAt")
  SELECT id,id,'credential',id,'retired',now() FROM "user" WHERE id IN ('d','r');
INSERT INTO passkey (id,"userId","publicKey","credentialID",counter,"deviceType","backedUp")
  SELECT id,id,'test',id,1,'singleDevice',false FROM "user" WHERE id IN ('d','r');
INSERT INTO session (id,"expiresAt",token,"updatedAt","userId") VALUES ('s',now(),'old',now(),'r');
INSERT INTO verification (id,identifier,value,"expiresAt") VALUES ('v','test','old',now());
INSERT INTO "rateLimit" (id,key,count,"lastRequest") VALUES ('l','test',1,1);
SQL
  cat scripts/recovery/begin-reconciliation.sql
  cat <<'SQL'
DO $$ BEGIN
  IF current_setting('idle_in_transaction_session_timeout')::interval <> interval '15 minutes'
    OR current_setting('statement_timeout')::interval <> interval '5 minutes'
    OR current_setting('lock_timeout')::interval <> interval '4 seconds'
  THEN RAISE EXCEPTION 'Unexpected reconciliation limits'; END IF;
END $$;
INSERT INTO recovery_actions VALUES ('r','retire-credentials'),('d','delete-user');
SQL
  cat scripts/recovery/reconcile.sql
  cat <<'SQL'
DO $$ BEGIN
  IF EXISTS (SELECT FROM session) OR EXISTS (SELECT FROM verification) OR EXISTS (SELECT FROM "rateLimit")
    OR (SELECT array_agg(id ORDER BY id) FROM "user") IS DISTINCT FROM ARRAY['r','u']
    OR (SELECT array_agg(id) FROM account) IS DISTINCT FROM ARRAY['a']
    OR (SELECT array_agg(id) FROM passkey) IS DISTINCT FROM ARRAY['k']
  THEN RAISE EXCEPTION 'Recovery reconciliation failed'; END IF;
END $$;
SQL
} | docker exec -i "$db" psql -X -1 -U immune_routes_app -d postgres -v ON_ERROR_STOP=1

# Build the independent export job from its allowlisted context, then verify
# partial export, duplicate object and bad response handling without a network.
job_image="immune-routes-recovery-test:$(node -p 'crypto.randomUUID()')"
bash scripts/recovery/cloud/build.sh "$job_image"
