#!/usr/bin/env bash
# Extract the CLI from the same Dependabot-managed image in validation and deploy.
set -euo pipefail
ref=$(docker compose -f .github/compose.yaml config --images terraform)
[[ "$ref" =~ ^hashicorp/terraform:[0-9]+\.[0-9]+\.[0-9]+@sha256:[0-9a-f]{64}$ ]]
dir=$(mktemp -d "$RUNNER_TEMP/terraform.XXXXXXXX")
cid=$(docker create --platform linux/amd64 "$ref")
trap 'docker rm "$cid" >/dev/null' EXIT
docker cp "$cid:/bin/terraform" "$dir/terraform"
"$dir/terraform" version
echo "$dir" >> "$GITHUB_PATH"
