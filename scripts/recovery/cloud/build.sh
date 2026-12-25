#!/bin/bash
# Build and test locally. Only the isolated build needs network access.
set -euo pipefail
postgres=$(IR_POSTGRES_PASSWORD=unused docker compose config --images db)
[[ "$postgres" =~ ^postgres:19-alpine@sha256:[a-f0-9]{64}$ ]]
context=$(mktemp -d)
trap 'rm -rf "$context"' EXIT
cp scripts/recovery/cloud/{upload.sh,Dockerfile} scripts/recovery/export.sh "$context/"
docker buildx build --platform linux/amd64 --provenance=false --load \
  --build-arg "POSTGRES=$postgres" -t "${1:?local image tag}" "$context"
bash scripts/recovery/cloud/test.sh "$1"
