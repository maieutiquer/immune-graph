#!/usr/bin/env bash
# Run in the service Terraform root under the environment's release lock.
set -euo pipefail
umask 077
: "${TF_VAR_environment:?}" "${TF_VAR_image:?}" "${TF_VAR_database_secret_version:?}"
: "${TF_VAR_auth_secret_version:?}" "${TF_VAR_google_oauth_secret_version:?}"
: "${TF_VAR_project_id:?}" "${TF_VAR_region:?}" "${BOOTSTRAP:?}" "${ROLLBACK:?}"
TF_DATA_DIR=$(mktemp -d)
export TF_DATA_DIR
trap 'rm -rf "$TF_DATA_DIR"' EXIT
plan="$TF_DATA_DIR/release.tfplan"

# Refresh can reveal out-of-band configuration before the drift check runs.
# Only machine-readable results go to callers. Never echo provider diagnostics.
release_terraform() (
  case "$1" in
    show|output) ;;
    *) exec >/dev/null ;;
  esac
  terraform "$@" 2>/dev/null || {
    echo "::error::Terraform $1 failed. Inspect the service and state privately before retrying." >&2
    return 1
  }
)

release_terraform init -input=false -lockfile=readonly \
  -backend-config="bucket=$STATE_BUCKET" -backend-config="prefix=$TF_VAR_environment"

# jq diagnostics can quote values from malformed plans and state.
make_plan() {
  release_terraform plan -input=false -lock-timeout=3m -out="$plan" "$@"
  # Refuse destructive changes and mismatched targets before applying.
  release_terraform show -json "$plan" > "$TF_DATA_DIR/plan.json"
  jq 2>/dev/null -e -f "$GITHUB_WORKSPACE/scripts/cloud-run-drift.jq" "$TF_DATA_DIR/plan.json" >/dev/null || {
      echo "::error::Cloud Run configuration drifted outside Terraform. Review the live service before applying."
      exit 1
    }
  jq 2>/dev/null -e --arg host "$PUBLIC_HOST" --arg runURL "$CLOUD_RUN_URL" \
    --arg target "$TF_VAR_environment" \
    --arg databaseVersion "$TF_VAR_database_secret_version" \
    --arg authVersion "$TF_VAR_auth_secret_version" \
    --arg googleVersion "$TF_VAR_google_oauth_secret_version" '
    .variables.environment.value == $target and
    (.variables.database_secret_version.value | tostring) == $databaseVersion and
    (.variables.auth_secret_version.value | tostring) == $authVersion and
    (.variables.google_oauth_secret_version.value | tostring) == $googleVersion and
    .planned_values.outputs.public_host.value == $host and
    .planned_values.outputs.cloud_run_url.value == $runURL and
    .variables.image.value == $ENV.TF_VAR_image and
    .planned_values.outputs.deployed_image.value == $ENV.TF_VAR_image and
    ([.resource_changes[] | select(.mode == "managed")] |
      length == 1 and
      .[0].address == "google_cloud_run_v2_service.app" and
      (.[0].change.after |
        .name == "immune-routes" and
        .project == $ENV.TF_VAR_project_id and .location == $ENV.TF_VAR_region and
        (.template | length) == 1 and
        .template[0].service_account == ("immune-routes-runtime@" + $ENV.TF_VAR_project_id + ".iam.gserviceaccount.com") and
        (.template[0].containers | length) == 1 and
        .template[0].containers[0].image == $ENV.TF_VAR_image)) and
    all(.resource_changes[]; (.change.actions | index("delete")) == null)' "$TF_DATA_DIR/plan.json" >/dev/null || {
      echo "::error::Plan does not match the reviewed Cloud Run service, runtime identity or image."
      exit 1
    }
}

apply_plan() {
  local current
  current=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq .object.sha)
  [[ "$current" == "$GITHUB_SHA" ]] || {
    echo "::error::main changed before apply. Restart Deploy with its current commit."
    exit 1
  }
  release_terraform apply -input=false -lock-timeout=3m "$plan"
  local deployed_image
  deployed_image=$(release_terraform output -raw deployed_image)
  [[ "$deployed_image" == "$TF_VAR_image" ]] || exit 1
}

# A failed candidate still has its own public URL. Retire only this run's tag,
# using a fresh plan that cannot route traffic to latest or edit the template.
retire_preview() {
  make_plan "-var=preview={serving=\"$serving\"}"
  jq 2>/dev/null -e --arg phase promote -f "$GITHUB_WORKSPACE/scripts/cloud-run-drift.jq" "$TF_DATA_DIR/plan.json" >/dev/null
  jq 2>/dev/null -e --arg tag "$tag" --arg serving "$serving" --arg candidate "$candidate" "$change"' |
    def pinned:
      .percent == 100 and .type == "TRAFFIC_TARGET_ALLOCATION_TYPE_REVISION" and
      (.revision | split("/")[-1]) == $serving and (.tag // "") == "";
    .actions == ["update"] and
    .before.reconciling == false and
    (.before.latest_ready_revision | split("/")[-1]) == $candidate and
    (.before.latest_created_revision | split("/")[-1]) == $candidate and
    (.before.traffic_statuses | length == 2 and any(.[]; pinned) and
      any(.[]; .tag == $tag and (.percent // 0) == 0 and (.revision | split("/")[-1]) == $candidate)) and
    (.after.traffic | length == 1 and (.[0] | pinned))' "$TF_DATA_DIR/plan.json" >/dev/null
  apply_plan
  release_terraform show -json | jq 2>/dev/null -e --arg serving "$serving" '
    .values.root_module.resources[] | select(.address == "google_cloud_run_v2_service.app") | .values |
    .reconciling == false and (.traffic_statuses | length == 1 and .[0].percent == 100 and
      (.[0].tag // "") == "" and (.[0].revision | split("/")[-1]) == $serving)' >/dev/null
  echo "Retired $tag. Traffic remains on $serving." >> "$GITHUB_STEP_SUMMARY"
}

preview_failed() {
  local result=$? cleanup=1
  set +e
  if [[ -n "${candidate:-}" ]]; then
    # Keep errexit active inside make_plan and apply_plan. A cleanup error
    # must still report the exposed tag, including when main moved.
    (set -e; retire_preview)
    cleanup=$?
  fi
  rm -rf "$TF_DATA_DIR"
  if [[ "$cleanup" == 0 ]]; then exit "$result"; fi
  echo "::error::Preview cleanup unconfirmed for $tag. Freeze deployments and inspect traffic."
  echo "Inspect $tag and traffic to $serving before resuming. Follow docs/release.md." >> "$GITHUB_STEP_SUMMARY"
  exit "$result"
}

# Read the revision from the applied state, independently of the HTTP endpoint.
# Reject a failed reconciliation even if an older revision is still serving.
revision() {
  release_terraform show -json | jq 2>/dev/null -er --arg tag "${1:-}" '
    .values.root_module.resources[] | select(.address == "google_cloud_run_v2_service.app") | .values |
    select(.reconciling == false and .template[0].containers[0].image == $ENV.TF_VAR_image) |
    (.latest_ready_revision | split("/")[-1]) as $ready |
    select(($ready | test("^immune-routes-[a-z0-9-]+$")) and
      (.latest_created_revision | split("/")[-1]) == $ready) |
    .traffic_statuses | map(select(if $tag == "" then .percent == 100
      else .tag == $tag and (.percent // 0) == 0 end)) |
    select(length == 1 and (.[0].revision | split("/")[-1]) == $ready) | $ready'
}

# The recovery image verified in both environments by Deploy 51823099452 predates the marker.
# Only this digest, and only through the verified rollback path, may omit it.
legacy=sha256:8fa6ab4c21c3306769e7edef082d8cf6242fa44f9635f55e140df6848a8ad787
smoke() {
  local expected=$1
  if [[ "$ROLLBACK" == true && "${TF_VAR_image##*@}" == "$legacy" ]]; then
    expected=legacy
    echo "::warning::Legacy rollback. Only the control plane can attest the serving revision."
  fi
  # Request a fresh, audience-bound token for each smoke check. Keep the
  # workflow's OIDC request credential out of the smoke process.
  local token
  token=$(bash "$GITHUB_WORKSPACE/scripts/readiness-token.sh" "$PUBLIC_HOST")
  echo "::add-mask::$token"
  READINESS_TOKEN="$token" env -u ACTIONS_ID_TOKEN_REQUEST_TOKEN -u ACTIONS_ID_TOKEN_REQUEST_URL \
    -u GOOGLE_OAUTH_ACCESS_TOKEN -u GH_TOKEN node "$GITHUB_WORKSPACE/scripts/smoke.mjs" "$2" "${3:-}" "$expected"
}

make_plan
change='.resource_changes[] | select(.address == "google_cloud_run_v2_service.app") | .change'
actions=$(jq 2>/dev/null -er "$change | .actions | join(\",\")" "$TF_DATA_DIR/plan.json")
if [[ "$BOOTSTRAP" == true ]]; then
  [[ "$actions" == create && "$ROLLBACK" == false ]] || exit 1
  apply_plan
  candidate=$(revision)
  smoke "$candidate" "$CLOUD_RUN_URL" "$PUBLIC_HOST"
  echo "Created $candidate. Public verification pending. Complete domain setup, revoke creation access and run a normal Deploy." >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi
[[ "$actions" == update || "$actions" == no-op ]] || {
  echo "::error::An initial service creation requires an explicit bootstrap request."
  exit 1
}
if [[ "$ROLLBACK" == false ]]; then
  [[ "$REHEARSED_REVISION" =~ ^immune-routes-[a-z0-9-]+$ ]] || exit 1
  jq 2>/dev/null -e --arg rehearsed "$REHEARSED_REVISION" "$change"' |
    .before.traffic_statuses | map(select(.percent == 100)) |
    length == 1 and (.[0].revision | split("/")[-1]) == $rehearsed' "$TF_DATA_DIR/plan.json" >/dev/null || {
      echo "::error::Serving revision changed since rehearsal. Restart Deploy."
      exit 1
    }
  if [[ -n "${INFERRED_SOURCE:-}" ]]; then
    # The template identifies the serving image only when latest is serving.
    # A previous interrupted preview or legacy rollback needs an explicit record.
    previous=$(jq 2>/dev/null -er --arg serving "$REHEARSED_REVISION" "$change"' | .before |
      select((.latest_ready_revision | split("/")[-1]) == $serving and
             (.latest_created_revision | split("/")[-1]) == $serving) |
      .template[0].containers[0].image | split("@")[-1]' "$TF_DATA_DIR/plan.json")
    [[ "$previous" =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1
    printf '%s' "$GOOGLE_OAUTH_ACCESS_TOKEN" |
      DOCKER_CONFIG="$TF_DATA_DIR" docker login -u oauth2accesstoken --password-stdin "$REGISTRY"
    skopeo inspect --raw --authfile "$TF_DATA_DIR/config.json" "docker://$VERIFIED_REPOSITORY@$previous" > "$TF_DATA_DIR/immune-routes"
    rm -f "$TF_DATA_DIR/config.json"
    EXPECTED_DIGEST=$previous bash "$GITHUB_WORKSPACE/scripts/verify-release.sh" "$TF_DATA_DIR/immune-routes" "$INFERRED_SOURCE"
  fi
  # Even a no-op release must reconcile its live journal. Never run HEAD
  # migrations during a rollback. A failed job leaves traffic untouched.
  node "$GITHUB_WORKSPACE/scripts/migrate-release.mjs"
  token=$(bash "$GITHUB_WORKSPACE/scripts/readiness-token.sh" "$PUBLIC_HOST")
  echo "::add-mask::$token"
  printf 'X-Readiness-Token: %s\n' "$token" |
    curl -fsS --header @- --max-time 25 --proto '=https' "https://$PUBLIC_HOST/readyz" |
    jq -e '.status == "ready"' >/dev/null || {
      echo "::error::Serving revision failed readiness after migration. Check compatibility before retrying."
      exit 1
    }
  unset token
  echo "Drizzle journal, schema and runtime permissions verified for $TF_VAR_environment." >> "$GITHUB_STEP_SUMMARY"
fi
if [[ "$actions" == update ]]; then
  # An interrupted preview can leave latest != serving. Use actual traffic.
  serving=$(jq 2>/dev/null -er "$change | .before.traffic_statuses | map(select(.percent == 100)) |
    select(length == 1) | .[0].revision | split(\"/\")[-1]" "$TF_DATA_DIR/plan.json")
  [[ "$serving" =~ ^immune-routes-[a-z0-9-]+$ ]] || exit 1
  echo "Previously serving revision $serving. Check schema and credential compatibility before restoring it." >> "$GITHUB_STEP_SUMMARY"
  tag="verify-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
  make_plan "-var=preview={serving=\"$serving\",tag=\"$tag\"}"
  jq 2>/dev/null -e --arg serving "$serving" --arg tag "$tag" "$change"' |
    .before.traffic_statuses as $current | .after.traffic as $next |
    .actions == ["update"] and
    any($current[]; .percent == 100 and (.revision | split("/")[-1]) == $serving) and
    ($next | length) == 2 and
    any($next[]; .percent == 100 and .revision == $serving and .type == "TRAFFIC_TARGET_ALLOCATION_TYPE_REVISION") and
    any($next[]; .percent == 0 and .tag == $tag and .type == "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST")' "$TF_DATA_DIR/plan.json" >/dev/null
  echo "Preview $tag must be removed before resuming deployments if this run is interrupted." >> "$GITHUB_STEP_SUMMARY"
  trap preview_failed EXIT
  apply_plan
  candidate=$(revision "$tag")
  smoke "$candidate" "https://$tag---${CLOUD_RUN_URL#https://}" "$PUBLIC_HOST"

  # Promote only the template and tagged revision just tested.
  make_plan
  jq 2>/dev/null -e --arg phase promote -f "$GITHUB_WORKSPACE/scripts/cloud-run-drift.jq" "$TF_DATA_DIR/plan.json" >/dev/null
  jq 2>/dev/null -e --arg tag "$tag" --arg candidate "$candidate" --arg serving "$serving" "$change"' |
    .actions == ["update"] and
    (.before.latest_ready_revision | split("/")[-1]) == $candidate and
    any(.before.traffic_statuses[]; .percent == 100 and (.revision | split("/")[-1]) == $serving) and
    any(.before.traffic_statuses[]; .tag == $tag and (.percent // 0) == 0 and (.revision | split("/")[-1]) == $candidate) and
    (.after.traffic | length == 1 and .[0].percent == 100 and .[0].type == "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST")
    ' "$TF_DATA_DIR/plan.json" >/dev/null
  echo "Switching traffic to $candidate. If verification fails, inspect live traffic and follow the release recovery guide." >> "$GITHUB_STEP_SUMMARY"
  apply_plan
  trap 'rm -rf "$TF_DATA_DIR"' EXIT
  serving_revision=$(revision)
  [[ "$serving_revision" == "$candidate" ]] || exit 1
else
  candidate=$(revision)
fi
url=$(release_terraform output -raw service_url)
[[ "$url" == "https://$PUBLIC_HOST" ]] || exit 1
smoke "$candidate" "$CLOUD_RUN_URL" "$PUBLIC_HOST"
smoke "$candidate" "$url"
echo "Provider and public smoke checks passed for $candidate at $url." >> "$GITHUB_STEP_SUMMARY"
echo "url=$url" >> "$GITHUB_OUTPUT"
echo "revision=$candidate" >> "$GITHUB_OUTPUT"
