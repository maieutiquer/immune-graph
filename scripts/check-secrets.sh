#!/usr/bin/env bash
# Scan the index, including staged changes. Never mount the live checkout or
# its Git database. Neither the scanner nor its diagnostics need network access.
set -euo pipefail
image=$(docker compose -f .github/compose.yaml config --images gitleaks)
[[ "$image" =~ ^zricethezav/gitleaks:v[0-9.]+@sha256:[a-f0-9]{64}$ ]]
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/files" "$work/probes"
git checkout-index --all --prefix="$work/files/"

# --ignore-gitleaks-allow covers inline comments only. The scanner also
# honors an ignore file at the scan root, independently of that flag.
if [[ -e "$work/files/.gitleaksignore" || -L "$work/files/.gitleaksignore" ]]; then
  echo 'Unexpected .gitleaksignore in the Git index.' >&2
  exit 1
fi

scan() {
  local target=$1
  shift
  docker run --user "$(id -u):$(id -g)" --rm --network none --read-only --cap-drop=ALL \
    --security-opt=no-new-privileges --volume "$work:/scan:ro" \
    "$image" dir --config /scan/files/.github/gitleaks.toml --no-banner \
    --ignore-gitleaks-allow --redact --exit-code 23 "$@" "/scan/$target"
}

# A broken matcher should fail even on a clean tree. Assemble synthetic
# sentinels here to keep them out of the source scan.
printf 'AGE-SECRET-KEY-1%058d\n' 0 > "$work/probes/age.txt"
printf 'postgresql://test:%s@%s/db\n' fake dummy.neon.tech > "$work/probes/db.txt"
printf 'sk1_%064d\n' 0 > "$work/probes/dns.txt"
printf 'BETTER_AUTH_SECRET=%064d\n' 0 > "$work/probes/auth.txt"
printf '{"secret":"%064d"}\n' 0 > "$work/probes/hosted.txt"
printf 'BETTER_AUTH_SECRET={"secret":"%032d-example"}\n' 0 > "$work/probes/bundle.txt"
printf 're_%032d\n' 0 > "$work/probes/resend.txt"
printf 'napi_%032d\n' 0 > "$work/probes/neon.txt"
printf 'NEON_API_KEY=%032d\n' 0 > "$work/probes/neon-env.txt"
printf 'GOCSPX-%032d\n' 0 > "$work/probes/oauth.txt"
status=0
scan probes --verbose > "$work/check" 2>&1 || status=$?
if [[ "$status" != 23 ]]; then
  echo "Secret scanner failed its synthetic checks (status $status)." >&2
  exit 1
fi
for rule in ir-recovery ir-database ir-dns ir-auth ir-hosted-auth ir-resend ir-neon ir-oauth; do
  grep -Fq "$rule" "$work/check" || { echo "Missing secret rule $rule" >&2; exit 1; }
done
for fixture in hosted bundle resend neon neon-env oauth; do
  grep -Fq "/probes/$fixture.txt" "$work/check" || { echo "Missing $fixture probe" >&2; exit 1; }
done
# Only report locations and rule names. Even redacted snippets may contain
# additional secrets on the same line.
status=0
scan files --verbose > "$work/results" 2>&1 || status=$?
if [[ "$status" == 23 ]]; then
  grep -E '^(RuleID|File|Line):' "$work/results" >&2
elif [[ "$status" != 0 ]]; then
  echo "Secret scanner failed (status $status)." >&2
fi
exit "$status"
