#!/usr/bin/env bash
# The signed subject is the raw manifest named "immune-routes", not the
# archive or a registry-specific URL. Print only the verified original SHA.
set -euo pipefail

manifest=$1
expected_source=${2:-$GITHUB_SHA}
[[ "${manifest##*/}" == immune-routes && "$EXPECTED_DIGEST" =~ ^sha256:[a-f0-9]{64}$ ]] || exit 1
[[ "sha256:$(shasum -a 256 "$manifest" | cut -d' ' -f1)" == "$EXPECTED_DIGEST" ]] || exit 1
verify=(gh attestation verify "$manifest" --repo "$GITHUB_REPOSITORY"
  --signer-workflow "$GITHUB_REPOSITORY/.github/workflows/deploy.yml"
  --source-ref refs/heads/main --deny-self-hosted-runners)
if [[ "$ROLLBACK" == false ]]; then
  verify+=(--source-digest "$expected_source")
else
  [[ "$ROLLBACK" == true ]] || exit 1
fi
# Use GitHub's certificate, never the workflow-controlled predicate fields.
source_sha=$("${verify[@]}" --predicate-type https://slsa.dev/provenance/v1 --format json |
  jq -er '.[0].verificationResult.signature.certificate.sourceRepositoryDigest')
[[ "$source_sha" =~ ^[0-9a-f]{40}$ ]] || exit 1
if [[ "$ROLLBACK" == false ]]; then
  [[ "$source_sha" == "$expected_source" ]] || exit 1
else
  verify+=(--source-digest "$source_sha")
fi
"${verify[@]}" --predicate-type https://spdx.dev/Document/v2.3 > /dev/null
echo "$source_sha"
