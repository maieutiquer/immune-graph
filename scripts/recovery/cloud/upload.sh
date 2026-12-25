#!/bin/bash
# A dedicated reader is mounted from Secret Manager. The decryption identity
# stays offline. Upload only after both pg_dump and age exit successfully.
set -euo pipefail
umask 077
[[ "$BUCKET" =~ ^immune-routes-recovery-[0-9]+$ ]]
[[ "$RECIPIENT" =~ ^age1[a-z0-9]+$ ]]
archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
name=$(date -u +%F).dump.age
bash /recovery/export.sh "$TARGET" cloud < /reader/login | age -r "$RECIPIENT" > "$archive"
size=$(wc -c < "$archive")
(( size > 200 && size <= 67108864 ))

# Keep tokens out of process arguments and never follow redirects.
token=$(curl -q -fsS --noproxy '*' --max-time 10 -H 'Metadata-Flavor: Google' \
  http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token |
  jq -er '.access_token | select(type=="string" and length>0)')
printf 'Authorization: Bearer %s\n' "$token" |
  curl -q -fsS --proto '=https' --max-time 90 --header @- \
    -H 'Content-Type: application/octet-stream' --data-binary "@$archive" \
    "https://storage.googleapis.com/upload/storage/v1/b/$BUCKET/o?uploadType=media&ifGenerationMatch=0&name=$name" |
  jq -e --arg b "$BUCKET" --arg n "$name" --arg size "$size" \
    '.bucket==$b and .name==$n and .size==$size and (.generation | tonumber > 0)' >/dev/null
echo 'Encrypted daily archive uploaded'
