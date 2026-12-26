#!/usr/bin/env bash
set -euo pipefail

check() {
  local expected=$1 change=$2 result
  local plan phase=${3:-drift}
  plan=$(jq -n '
    {template: [{containers: [{
      image: "original", env: [{name:"A",value:"private"}, {name:"B",value:"2"}]
    }]}], traffic: [{percent:100}]} as $service
    | {resource_drift:[{type:"google_cloud_run_v2_service",
        change: {actions:["update"], before:$service, after:$service}}]}
    | .resource_drift[0].change |= ('"$change"')')
  set --
  if [[ "$phase" == promote ]]; then
    set -- --arg phase promote
    plan=$(jq '{resource_changes:[{address:"google_cloud_run_v2_service.app",change:.resource_drift[0].change}]}' <<<"$plan")
  fi
  if result=$(jq "$@" -ef scripts/cloud-run-drift.jq <<<"$plan" 2>&1); then
    [[ "$expected" == pass ]]
  else
    [[ "$expected" != pass && "$result" == *"Cloud Run drift in $expected"* && "$result" != *private* ]]
  fi
}

check pass '.after.template[0].containers[0].env |= reverse'
check pass '.after.template[0].containers[0].build_info = []'
check pass '.after.latest_ready_revision = "new"'
check template.containers.env.value '.after.template[0].containers[0].env[0].value = "changed"'
check template.containers.image '.after.template[0].containers[0].image = "other"'
check traffic.percent '.after.traffic[0].percent = 0'
check scaling '.after.scaling = [{max_instance_count:10}]'
check ingress '.after.ingress = "other"'
check invoker_iam_disabled '.after.invoker_iam_disabled = true'
check "service deleted" '.actions = ["delete"] | .after = null'
check template.containers.env.value_source.secret_key_ref.version '
  .before.template[0].containers[0].env = [{name:"KEY",value_source:[{secret_key_ref:[{version:"1"}]}]}]
  | .after = .before
  | .after.template[0].containers[0].env[0].value_source[0].secret_key_ref[0].version = "2"'
check pass '
  .before.template[0] |= (.annotations = null | .labels = null
    | .containers[0] |= (.args = null | .command = null | .depends_on = null))
  | .after.template[0] |= (.annotations = {} | .labels = {}
    | .containers[0] |= (.args = [] | .command = [] | .depends_on = []))'
check template.annotations '.after.template[0].annotations = {"private":"value"}'
check template.labels '.after.template[0].labels = {"private":"value"}'
check template.containers.command '.after.template[0].containers[0].command = ["other"]'
check template.containers.depends_on '.after.template[0].containers[0].depends_on = ["other"]'
check template.containers.args '
  .before.template[0].containers[0].args = ["a","b"]
  | .after.template[0].containers[0].args = ["b","a"]'

check pass '.after.labels = {} | .after.annotations = {} | .after.custom_audiences = []'
check labels '.after.labels = {"private":"value"}'
check annotations '.after.annotations = {"private":"value"}'
check custom_audiences '.after.custom_audiences = ["private"]'
check template.containers.env '.after.template[0].containers[0].env |= .[0:1]'
check template.containers.image 'del(.after.template[0].containers[0].image)'
check pass '.after.traffic[0].percent = 0' promote
check custom_audiences '.after.custom_audiences = ["private"]' promote
check template.containers.image '.after.template[0].containers[0].image = "other"' promote
if result=$(jq --arg phase promote -ef scripts/cloud-run-drift.jq <<< '{"resource_changes":[]}' 2>&1); then exit 1; fi
[[ "$result" == *"Missing promotion target"* ]]

check effective_labels '.after.effective_labels = {"private":"value"}'
check effective_annotations '.before.effective_annotations = {"private":"value"}'
check pass '.before.custom_audiences = ["a","b"] | .after.custom_audiences = ["b","a"]'
check labels '.after.labels = {"private":"value"}' promote
check annotations '.after.annotations = {"private":"value"}' promote
check effective_labels '.after.effective_labels = {"private":"value"}' promote
check effective_annotations '.after.effective_annotations = {"private":"value"}' promote
check pass '.before.effective_labels = {"private":"value"} | .after_unknown.effective_labels = true' promote
check effective_labels '.before.effective_labels = {"private":"value"} | .after_unknown.effective_labels = true'
check annotations '.before.effective_labels = {"private":"value"} | .after_unknown.effective_labels = true | .after.annotations = {"private":"value"}' promote
