#!/usr/bin/env bash
# Run in the service Terraform root under the environment's release lock.
set -euo pipefail
umask 077
: "${TF_VAR_environment:?}" "${TF_VAR_image:?}" "${TF_VAR_database_secret_version:?}"
: "${TF_VAR_auth_secret_version:?}" "${TF_VAR_google_oauth_secret_version:?}"
TF_DATA_DIR=$(mktemp -d)
export TF_DATA_DIR
trap 'rm -rf "$TF_DATA_DIR"' EXIT
plan="$TF_DATA_DIR/release.tfplan"
terraform init -input=false -lockfile=readonly \
  -backend-config="bucket=$STATE_BUCKET" -backend-config="prefix=$TF_VAR_environment"

make_plan() {
  terraform plan -input=false -lock-timeout=3m -out="$plan" "$@"
  # Refuse destructive changes and mismatched targets before applying.
  terraform show -json "$plan" > "$TF_DATA_DIR/plan.json"
  # Compare the live service with the prior state before deploying the
  # new image. Ignore provider-computed metadata such as revision IDs.
  jq -e 'all(.resource_drift[]? | select(.type == "google_cloud_run_v2_service");
    .change.actions != ["delete"] and
    (.change.before | {ingress,invoker_iam_disabled,scaling,template,traffic}) ==
    (.change.after | {ingress,invoker_iam_disabled,scaling,template,traffic}))' "$TF_DATA_DIR/plan.json" >/dev/null || {
      echo "::error::Cloud Run configuration drifted outside Terraform. Review the live service before applying."
      exit 1
    }
  jq -e --arg host "$PUBLIC_HOST" --arg runURL "$CLOUD_RUN_URL" \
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
    all(.resource_changes[]?; (.change.actions | index("delete")) == null)' "$TF_DATA_DIR/plan.json" >/dev/null
}

apply_plan() {
  [[ "$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq .object.sha)" == "$GITHUB_SHA" ]]
  terraform apply -input=false -lock-timeout=3m "$plan"
  [[ "$(terraform output -raw deployed_image)" == "$TF_VAR_image" ]]
}

smoke() {
  env -u GOOGLE_OAUTH_ACCESS_TOKEN -u GH_TOKEN node "$GITHUB_WORKSPACE/scripts/smoke.mjs" "$@"
}

# A first deployment has no previous revision or mapped custom domain.
make_plan
change='.resource_changes[] | select(.address == "google_cloud_run_v2_service.app") | .change'
actions=$(jq -er "$change | .actions | join(\",\")" "$TF_DATA_DIR/plan.json")
if [[ "$actions" == create ]]; then
  apply_plan
else
  [[ "$actions" == update || "$actions" == no-op ]]
  if [[ "$actions" == update ]]; then
    # A previous interrupted preview can leave latest != serving. Use actual traffic.
    serving=$(jq -er "$change | .before.traffic_statuses | map(select(.percent == 100)) |
      select(length == 1) | .[0].revision | split(\"/\")[-1]" "$TF_DATA_DIR/plan.json")
    [[ "$serving" =~ ^immune-routes-[a-z0-9-]+$ ]]
    tag="verify-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
    make_plan "-var=preview={serving=\"$serving\",tag=\"$tag\"}"
    jq -e --arg serving "$serving" --arg tag "$tag" "$change"' |
      .before.traffic_statuses as $current | .after.traffic as $next |
      any($current[]; .percent == 100 and (.revision | split("/")[-1]) == $serving) and
      any($next[]; .percent == 100 and .revision == $serving) and
      any($next[]; .percent == 0 and .tag == $tag)' "$TF_DATA_DIR/plan.json" >/dev/null
    apply_plan
    smoke "https://$tag---${CLOUD_RUN_URL#https://}" "$PUBLIC_HOST"

    # Promote only the template just tested. Fail closed if anything drifted.
    make_plan
    jq -e --arg tag "$tag" "$change"' |
      .before.template == .after.template and
      any(.before.traffic_statuses[]; .tag == $tag and (.percent // 0) == 0) and
      (.after.traffic | length == 1 and .[0].percent == 100 and .[0].type == "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST")
      ' "$TF_DATA_DIR/plan.json" >/dev/null
    apply_plan
  fi
fi
url=$(terraform output -raw service_url)
[[ "$url" == "https://$PUBLIC_HOST" ]]
echo "url=$url" >> "$GITHUB_OUTPUT"
smoke "$CLOUD_RUN_URL" "$PUBLIC_HOST"
if [[ "$actions" != create ]]; then smoke "$url"; fi
