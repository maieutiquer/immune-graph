#!/usr/bin/env bash
# Run only in a read-only job without environment credentials or OIDC.
set -euo pipefail
case "$TARGET" in
  staging) host=staging.immuneroutes.org ;;
  production) host=www.immuneroutes.org ;;
  *) exit 1 ;;
esac
health=$(curl --silent --show-error --fail --max-time 25 --max-filesize 4096 --retry 2 "https://$host/health")
revision=$(jq -ser 'select(length == 1) | .[0] | select(.status == "ok") | .revision // ""' <<< "$health")
source_sha=$(jq -er '.source // ""' <<< "$health")
if [[ -z "$source_sha" && -n "$LEGACY_BASELINE" ]]; then
  # The one historical image without even a revision marker is checked by Terraform too.
  [[ -n "$revision" ]] || revision=${LEGACY_BASELINE%%:*}
  [[ "$LEGACY_BASELINE" == "$revision:"* ]] || exit 1
  source_sha=${LEGACY_BASELINE#*:}
  [[ "$source_sha" =~ ^[a-f0-9]{40}$ ]] || exit 1
  echo "inferred=$source_sha" >> "$GITHUB_OUTPUT"
elif [[ -z "$source_sha" ]]; then
  # One-time upgrade from an image with no source marker. A successful
  # deployment only suggests a SHA. Promotion must verify its attestation.
  endpoint="repos/$GITHUB_REPOSITORY/deployments"
  deployments=$(gh api "$endpoint?environment=$TARGET&per_page=20" --jq '.[] | [.id, .sha] | @tsv')
  while read -r id sha; do
    [[ "$id" =~ ^[0-9]+$ ]] || exit 1
    state=$(gh api "$endpoint/$id/statuses" --jq '.[0].state')
    if [[ "$state" == success ]]; then
      source_sha=$sha
      break
    fi
  done <<< "$deployments"
  [[ "$source_sha" =~ ^[a-f0-9]{40}$ ]] || exit 1
  echo "inferred=$source_sha" >> "$GITHUB_OUTPUT"
fi
unset GH_TOKEN
[[ "$revision" =~ ^immune-routes-[a-z0-9-]+$ && "$source_sha" =~ ^[a-f0-9]{40}$ ]] || exit 1
# Never install a PR branch or arbitrary commit named by an HTTP response.
git rev-list --first-parent "$GITHUB_SHA" | grep -Fx "$source_sha" > /dev/null
env -u GITHUB_OUTPUT -u GITHUB_ENV -u GITHUB_STEP_SUMMARY -u GITHUB_PATH pnpm run test:upgrade "$source_sha"
printf 'revision=%s\nsource=%s\n' "$revision" "$source_sha" >> "$GITHUB_OUTPUT"
{
  printf '### %s release review\n\n' "$TARGET"
  printf 'Serving revision %s at %s passed the upgrade and rollback rehearsal against %s.\n\n' "$revision" "$source_sha" "$GITHUB_SHA"
  printf 'Candidate image %s. [Review the changes](%s/%s/compare/%s...%s).\n\n' "$EXPECTED_DIGEST" "$GITHUB_SERVER_URL" "$GITHUB_REPOSITORY" "$source_sha" "$GITHUB_SHA"
  echo 'Confirm independent review, scan findings, backup freshness and retained rollback digest separately. This rehearsal uses disposable data. The migration job checks the live journal before preview.'
} >> "$GITHUB_STEP_SUMMARY"
