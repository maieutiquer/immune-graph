#!/bin/bash
# Keep all fixtures, including the ephemeral age identity, in an offline tmpfs.
set -euo pipefail
docker run --rm -i --platform linux/amd64 --network none --read-only --cap-drop=ALL \
  --security-opt=no-new-privileges --tmpfs /tmp:rw,noexec,nosuid,size=32m \
  --tmpfs /reader:rw,noexec,nosuid,size=1m,mode=1777 \
  --entrypoint /bin/bash "${1:?local test image tag}" -es <<'TEST'
set -eu
umask 077
[[ $(id -un) == postgres && ! -e /usr/local/bin/gosu ]]
[[ $(pg_dump --version) == "pg_dump (PostgreSQL) 19."* ]]
[[ $(psql --version) == "psql (PostgreSQL) 19."* ]]
cd /tmp
age-keygen -o key 2>/dev/null
RECIPIENT=$(age-keygen -y key)
export RECIPIENT TARGET=staging BUCKET=immune-routes-recovery-123456789012
printf '%s\n' fake.neon.tech neondb immune_routes_backup_cloud_staging fake > /reader/login

# Stub only the database and HTTP transports, exercising real age, jq and shell.
psql() {
  case "$*" in
    *server_version_num*) echo 190000 ;;
    *pg_tables*) echo 'account passkey rateLimit session user verification' ;;
    *pg_table_size*) echo 2000 ;;
    *) exit 2 ;;
  esac
}
pg_dump() {
  echo 'fixture account data for the encrypted upload'
  [[ "$CASE" != partial ]]
}
curl() {
  if [[ "$*" == *metadata.google.internal* ]]; then
    echo '{"access_token":"fake-token"}'
    return
  fi
  [[ "$*" == *'ifGenerationMatch=0'* && "$*" != *fake-token* ]] || exit 2
  read -r line
  [[ "$line" == 'Authorization: Bearer fake-token' ]] || exit 3
  touch attempted
  while [[ "$1" != --data-binary ]]; do shift; done
  archive=${2#@}
  [[ $(age -d -i key "$archive") == 'fixture account data for the encrypted upload' ]] || exit 4
  size=$(wc -c < "$archive")
  case "$CASE" in
    duplicate) exit 22 ;;
    mismatch) size=0 ;;
  esac
  printf '{"bucket":"%s","name":"%s.dump.age","size":"%s","generation":"1"}\n' "$BUCKET" "$(date -u +%F)" "$size"
}
export -f psql pg_dump curl
for CASE in partial duplicate mismatch; do
  rm -f attempted
  export CASE
  if bash /recovery/upload.sh > result; then exit 1; fi
  [[ ! -s result ]]
  if [[ "$CASE" == partial ]]; then [[ ! -e attempted ]]; else [[ -e attempted ]]; fi
done
CASE=ok bash /recovery/upload.sh > result
grep -Fxq 'Encrypted daily archive uploaded' result
TEST
