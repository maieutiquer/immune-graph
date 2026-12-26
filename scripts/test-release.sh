#!/usr/bin/env bash
# No network, registry, cloud or real GitHub credentials in these fixtures.
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export GITHUB_REPOSITORY=example/app GITHUB_SERVER_URL=https://example.invalid
export TARGET=production LEGACY_BASELINE="" GITHUB_OUTPUT="$work/output" GITHUB_STEP_SUMMARY="$work/summary"
export LOG="$work/log"
export PATH="$work:$PATH"
export GITHUB_SHA=cccccccccccccccccccccccccccccccccccccccc
export PREVIOUS=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
export MANIFEST="$work/immune-routes"
printf 'manifest' > "$MANIFEST"
EXPECTED_DIGEST="sha256:$(shasum -a 256 "$MANIFEST" | cut -d' ' -f1)"
export EXPECTED_DIGEST
cat > "$work/gh" <<'GH'
#!/usr/bin/env bash
set -eu
case "$*" in
  "api repos/example/app/deployments?"*) printf '9 deadbeef\n8 %s\n' "$PREVIOUS"; exit 0 ;;
  "api repos/example/app/deployments/9/statuses"*) echo failure; exit 0 ;;
  "api repos/example/app/deployments/8/statuses"*) echo success; exit 0 ;;
esac
[[ "$*" == "attestation verify $MANIFEST --repo example/app --signer-workflow example/app/.github/workflows/deploy.yml --source-ref refs/heads/main --deny-self-hosted-runners"* ]] || exit 1
if [[ "$*" == *" --predicate-type https://spdx.dev/Document/v2.3" ]]; then
  [[ -z "${NO_SBOM:-}" && "$*" == *"--source-digest $TRUSTED "* ]] || exit 1
  echo sbom >> "$LOG"
else
  [[ -z "${NO_PROVENANCE:-}" && "$*" == *"--predicate-type https://slsa.dev/provenance/v1 --format json" ]] || exit 1
  if [[ "$ROLLBACK" == false ]]; then
    [[ "$*" == *"--source-digest $TRUSTED "* ]] || exit 1
  fi
  printf '[{"verificationResult":{"signature":{"certificate":{"sourceRepositoryDigest":"%s"}}}}]\n' "$TRUSTED"
  echo provenance >> "$LOG"
fi
GH
cat > "$work/curl" <<'CURL'
#!/usr/bin/env bash
host=www.immuneroutes.org
if [[ "$TARGET" == staging ]]; then host=staging.immuneroutes.org; fi
[[ "$*" == *"--fail --max-time 25 --max-filesize 4096 --retry 2 https://$host/health" ]] || exit 1
printf '%s' "$RESPONSE"
CURL
cat > "$work/git" <<'GIT'
#!/usr/bin/env bash
[[ "$*" == "rev-list --first-parent $GITHUB_SHA" ]] || exit 1
printf '%s\n' "$GITHUB_SHA" bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb "$PREVIOUS"
GIT
cat > "$work/pnpm" <<'PNPM'
#!/usr/bin/env bash
[[ "$*" == "run test:upgrade $PREVIOUS" && -z "${GH_TOKEN:-}" ]] || exit 1
[[ -z "${INCOMPATIBLE:-}" ]] || exit 1
echo upgrade >> "$LOG"
PNPM
chmod +x "$work/gh" "$work/git" "$work/curl" "$work/pnpm"
reject() {
  if "$@" > "$work/errors" 2>&1; then
    echo "Expected the release guard to fail."
    exit 1
  fi
}

export TRUSTED=$GITHUB_SHA ROLLBACK=false
bash scripts/verify-release.sh "$MANIFEST"
[[ "$(paste -sd ' ' "$LOG")" == "provenance sbom" ]] || exit 1
: > "$LOG"
export TRUSTED=$PREVIOUS
reject bash scripts/verify-release.sh "$MANIFEST"
export ROLLBACK=true
[[ "$(bash scripts/verify-release.sh "$MANIFEST")" == "$PREVIOUS" ]] || exit 1
[[ "$(paste -sd ' ' "$LOG")" == "provenance sbom" ]] || exit 1
TRUSTED=invalid reject bash scripts/verify-release.sh "$MANIFEST"
NO_PROVENANCE=yes reject bash scripts/verify-release.sh "$MANIFEST"
NO_SBOM=yes reject bash scripts/verify-release.sh "$MANIFEST"
echo tampered >> "$MANIFEST"
reject bash scripts/verify-release.sh "$MANIFEST"

export RESPONSE='{"status":"ok","revision":"immune-routes-123","source":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'
bash scripts/rehearse-release.sh
grep -qx 'revision=immune-routes-123' "$GITHUB_OUTPUT"
grep -qx "source=$PREVIOUS" "$GITHUB_OUTPUT"
: > "$GITHUB_OUTPUT"
TARGET=staging bash scripts/rehearse-release.sh
grep -qx 'revision=immune-routes-123' "$GITHUB_OUTPUT"
: > "$GITHUB_OUTPUT"
TARGET=invalid reject bash scripts/rehearse-release.sh
RESPONSE="${RESPONSE/ok/failure}" reject bash scripts/rehearse-release.sh
RESPONSE="${RESPONSE/immune-routes-123/invalid}" reject bash scripts/rehearse-release.sh
RESPONSE="$RESPONSE $RESPONSE" reject bash scripts/rehearse-release.sh
[[ ! -s "$GITHUB_OUTPUT" ]] || exit 1
INCOMPATIBLE=yes reject bash scripts/rehearse-release.sh
RESPONSE="${RESPONSE/$PREVIOUS/dddddddddddddddddddddddddddddddddddddddd}" reject bash scripts/rehearse-release.sh
export RESPONSE='{"status":"ok","revision":"immune-routes-123"}'
bash scripts/rehearse-release.sh
grep -qx "inferred=$PREVIOUS" "$GITHUB_OUTPUT"
: > "$GITHUB_OUTPUT"
LEGACY_BASELINE="immune-routes-999:$PREVIOUS" reject bash scripts/rehearse-release.sh
[[ ! -s "$GITHUB_OUTPUT" ]] || exit 1
LEGACY_BASELINE="immune-routes-123:$PREVIOUS" bash scripts/rehearse-release.sh
grep -qx 'revision=immune-routes-123' "$GITHUB_OUTPUT"
grep -qx "source=$PREVIOUS" "$GITHUB_OUTPUT"

# Rollback must tolerate changed copy while rejecting broken transport,
# database and origin behavior. Exercise the real client with local responses.
READINESS_TOKEN=synthetic node --input-type=module <<'JS'
import assert from "node:assert/strict";
const origin = "https://www.immuneroutes.org";
process.argv = ["node", "scripts/smoke.mjs", origin, "", "immune-routes-123"];
let scenario = "old";
globalThis.fetch = async (url, init) => {
  assert.equal(url.origin, origin);
  switch (url.pathname) {
    case "/health":
      return Response.json({status:"ok",revision:"immune-routes-123"}, {headers:{"Cache-Control":"no-store"}});
    case "/readyz":
      return Response.json({status:"ready"}, {status:scenario === "offline" ? 503 : 200});
    case "/mark.svg":
      return new Response("<svg/>", {headers:{"Content-Type":"image/svg+xml"}});
    case "/":
      return new Response('<main>Previous copy</main><script src="/assets/app.js"></script>', {headers:{
        "Content-Security-Policy":"script-src 'nonce-test'",
        "Content-Type":"text/html",
        "X-Content-Type-Options":"nosniff",
        "Cache-Control":"no-store",
        "Referrer-Policy":"strict-origin-when-cross-origin",
        "Strict-Transport-Security":scenario === "insecure" ? "" : "max-age=31536000",
      }});
    case "/_.data":
      assert.equal(init.headers.Origin, origin);
      return Response.json({correct:false, text:"Other feedback"}, {status:scenario === "origin" ? 400 : 200});
    default: assert.fail("Unexpected path");
  }
};
await import("./scripts/smoke.mjs?old");
for (scenario of ["offline","insecure","origin"]) {
  await assert.rejects(import("./scripts/smoke.mjs?" + scenario), assert.AssertionError);
}
process.env.ROLLBACK = "false";
await assert.rejects(import("./scripts/smoke.mjs?candidate"), /Recognise the pair/);
JS
