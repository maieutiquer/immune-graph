#!/usr/bin/env bash
# Exercise the real promotion decisions with disposable plans and no credentials.
set -euo pipefail
bash scripts/test-release.sh
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export GITHUB_WORKSPACE="$PWD" GITHUB_REPOSITORY=example/app GITHUB_SHA=reviewed
export GITHUB_OUTPUT="$work/output" GITHUB_STEP_SUMMARY="$work/summary" LOG="$work/log"
export GITHUB_RUN_ID=123 GITHUB_RUN_ATTEMPT=1 STATE_BUCKET=example
export PUBLIC_HOST=staging.immuneroutes.org CLOUD_RUN_URL=https://immune-routes-123.us-central1.run.app
export TF_VAR_environment=staging TF_VAR_project_id=example TF_VAR_region=us-central1
export TF_VAR_database_secret_version=1 TF_VAR_auth_secret_version=2 TF_VAR_google_oauth_secret_version=3
TF_VAR_image="example@sha256:$(printf '%064d' 1)"
export TF_VAR_image GH_TOKEN=dummy GOOGLE_OAUTH_ACCESS_TOKEN=dummy
# Keep the real smoke assertion in scope. An old or missing marker must
# fail at /health, before any other endpoint can make the check look green.
for response in '{"status":"ok"}' '{"status":"ok","revision":"immune-routes-old"}'; do
  node --input-type=module - "$response" <<'JS'
import assert from "node:assert/strict";
const response = process.argv[2];
process.argv = ["node", "scripts/smoke.mjs", "https://staging.immuneroutes.org", "", "immune-routes-new"];
globalThis.fetch = async (url) => {
  assert.equal(url.pathname, "/health");
  Date.now = () => Number.MAX_SAFE_INTEGER;
  return new Response(response, { headers: { "Cache-Control": "no-store" } });
};
await assert.rejects(import("./scripts/smoke.mjs"), /Unexpected Cloud Run revision/);
JS
done
IMAGE_SOURCE=reviewed ROLLBACK=false node --input-type=module <<'JS'
import assert from "node:assert/strict";
process.argv = ["node", "scripts/smoke.mjs", "https://staging.immuneroutes.org", "", "immune-routes-new"];
globalThis.fetch = async (url) => {
  assert.equal(url.pathname, "/health");
  Date.now = () => Number.MAX_SAFE_INTEGER;
  return Response.json({status:"ok", revision:"immune-routes-new", source:"other"}, {headers: {"Cache-Control":"no-store"}});
};
await assert.rejects(import("./scripts/smoke.mjs"), {actual:"other", expected:"reviewed"});
JS
cd "$work"
real_node=$(command -v node)
cat > gh <<'GH'
#!/usr/bin/env bash
[[ "$*" == "api repos/example/app/git/ref/heads/main --jq .object.sha" ]] || exit 1
if [[ "$CASE" == stale || "$CASE" == moved && "$(cat current)" == preview ]]; then echo superseded; else echo reviewed; fi
GH
export ACTIONS_ID_TOKEN_REQUEST_TOKEN=mock ACTIONS_ID_TOKEN_REQUEST_URL='https://issuer.invalid/?job=release'
cat > curl <<'CURL'
#!/usr/bin/env bash
set -eu
if [[ "$*" == *"https://staging.immuneroutes.org/readyz" && "$*" != *"issuer.invalid"* ]]; then
  grep -qx 'X-Readiness-Token: synthetic.probe.token'
  [[ "$CASE" != old-unready ]] || exit 1
  echo '{"status":"ready"}'
  exit 0
fi
[[ "$*" == *"https://issuer.invalid/?job=release&audience=https://staging.immuneroutes.org/readyz"* ]]
[[ "$*" == *"-fsS --header @- --max-time 10 --proto =https "* ]]
grep -q 'Authorization: bearer mock'
echo '{"value":"synthetic.probe.token"}'
CURL
cat > node <<'NODE'
#!/usr/bin/env bash
set -eu
if [[ "$1" == "$GITHUB_WORKSPACE/scripts/migrate-release.mjs" ]]; then
  [[ "$CASE" != stale && "$CASE" != fail-migration ]] || exit 1
  echo migrate >> "$LOG"
  exit 0
fi
[[ -z "${GH_TOKEN-}${GOOGLE_OAUTH_ACCESS_TOKEN-}${ACTIONS_ID_TOKEN_REQUEST_TOKEN-}${ACTIONS_ID_TOKEN_REQUEST_URL-}" ]] || exit 1
[[ "$READINESS_TOKEN" == synthetic.probe.token ]] || exit 1
expected=immune-routes-new
if [[ "$CASE" == legacy ]]; then expected=legacy; fi
[[ "$1" == "$GITHUB_WORKSPACE/scripts/smoke.mjs" && "$4" == "$expected" ]] || exit 1
case "$2" in
  https://verify-123-1---immune-routes-123.us-central1.run.app) probe=preview ;;
  "$CLOUD_RUN_URL") probe=provider ;;
  "https://$PUBLIC_HOST") probe=public ;;
  *) exit 1 ;;
esac
[[ "$probe" == public && -z "$3" || "$probe" != public && "$3" == "$PUBLIC_HOST" ]] || exit 1
echo "$probe" >> "$LOG"
[[ "$CASE" != "fail-$probe" && "$CASE" != unsafe ]] || exit 1
NODE
cat > terraform <<'TF'
#!/usr/bin/env bash
set -eu
echo "tf-marker-$1-stderr" >&2
case "$1" in
  init|plan|apply) echo "tf-marker-$1-stdout" ;;
esac
[[ "$CASE" != "error-$1" ]] || exit 1
case "$1" in
  init)
    [[ "$*" == "init -input=false -lockfile=readonly -backend-config=bucket=example -backend-config=prefix=staging" ]] || exit 1 ;;
  plan)
    [[ "$2" == -input=false && "$3" == -lock-timeout=3m ]] || exit 1
    case "$*" in
      *-var=preview=*tag=*) echo preview ;;
      *-var=preview=*) echo cleanup ;;
      *) [[ "$CASE" != broken-plan || "$(cat current)" != preview ]] || exit 1; echo final ;;
    esac > mode ;;
  apply)
    [[ "$2" == -input=false && "$3" == -lock-timeout=3m ]] || exit 1
    echo "apply-$(cat mode)" >> "$LOG"; cp mode current ;;
  output) if [[ "$3" == service_url ]]; then echo "https://$PUBLIC_HOST"; else echo "$TF_VAR_image"; fi ;;
  show)
    jq -n --arg mode "$(cat mode)" --arg current "$(cat current)" --argjson state "$([[ $# == 2 ]] && echo true || echo false)" '
    $ENV.CASE as $case |
    "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST" as $latest |
    {percent:100,revision:"immune-routes-old",type:"TRAFFIC_TARGET_ALLOCATION_TYPE_REVISION"} as $old |
    {percent:0,tag:"verify-123-1",type:$latest} as $tag |
    {name:"immune-routes",project:"example",location:"us-central1",
      template:[{service_account:"immune-routes-runtime@example.iam.gserviceaccount.com",containers:[{image:$ENV.TF_VAR_image}]}],
      reconciling:false,latest_ready_revision:"immune-routes-new",latest_created_revision:"immune-routes-new",
      traffic_statuses:(if $current == "preview" then [$old,$tag + {revision:"immune-routes-new"}]
        elif $current == "final" then [{percent:100,revision:"immune-routes-new"}] else [$old] end),
      traffic:(if $mode == "preview" then [$old,$tag] elif $mode == "cleanup" and $case != "unsafe" then [$old] else [{percent:100,type:$latest}] end)} as $app |
    {address:"google_cloud_run_v2_service.app",mode:"managed",type:"google_cloud_run_v2_service"} as $service |
    if $state then {values:{root_module:{resources:[$service + {values:$app}]}}}
    else {
      variables:{environment:{value:"staging"},database_secret_version:{value:1},auth_secret_version:{value:2},
        google_oauth_secret_version:{value:3},image:{value:$ENV.TF_VAR_image}},
      planned_values:{outputs:{public_host:{value:$ENV.PUBLIC_HOST},cloud_run_url:{value:$ENV.CLOUD_RUN_URL},deployed_image:{value:$ENV.TF_VAR_image}}},
      resource_changes:[$service + {change:{before:$app,after:$app,
        actions:[if $case == "create" then "create" elif $case == "no-op" then "no-op" else "update" end]}}]
    } |
    if ($case == "inferred" or $case == "mismatch") and $current == "old" then
      .resource_changes[0].change.before |= (
        .latest_created_revision = "immune-routes-old" |
        .latest_ready_revision = "immune-routes-old" |
        .template[0].containers[0].image = ("example@" + $ENV.PRIOR_DIGEST)
      )
    else . end |
    if $case == "wrong-image" then .resource_changes[0].change.after.template[0].containers[0].image = "other"
    elif $case == "wrong-project" then .resource_changes[0].change.after.project = "other"
    elif $case == "wrong-account" then .resource_changes[0].change.after.template[0].service_account = "other"
    elif $case == "malformed" then .resource_changes[0].change.before.traffic_statuses = "tf-marker"
    elif $case == "extra" then .resource_changes += [{mode:"managed",change:{actions:["create"]}}]
    elif $case == "drift" then .resource_drift = [$service + {change:{before:$app,after:($app | .traffic=[])}}]
    elif ($case == "reordered" or $case == "changed-value") and $current == "preview" then
      .resource_changes[0].change |= (
        .before.template[0].containers[0].build_info = [{}] |
        .before.template[0].containers[0].env = [{name:"A",value:"1"},{name:"B",value:"2"}] |
        .after.template[0].containers[0].env = (.before.template[0].containers[0].env | reverse) |
        if $case == "changed-value" then .after.template[0].containers[0].env[0].value = "3" else . end)
    elif $case == "retagged" and $current == "preview" then .resource_changes[0].change.before.traffic_statuses[1].revision = "immune-routes-other"
    else . end end'
    # Emit a matching revision before failing the post-switch state read.
    if [[ "$CASE" == failed-final-read && $# == 2 && "$(cat current)" == final ]]; then exit 1; fi ;;
  *) exit 1 ;;
esac
TF
chmod +x gh terraform node curl
export PATH="$work:$PATH"
# Run the actual Cloud Run client with fake HTTP and the same main guard.
digest=${TF_VAR_image##*@}
for scenario in update retry stale wrong-secret wrong-pin wrong-role wrong-command failed wrong-result; do
  CASE="$scenario" MIGRATION_SECRET_VERSION=1 BOOTSTRAP=false ROLLBACK=false TF_VAR_project_id=immune-routes-staging-example \
    EXPECTED_DIGEST="$digest" \
    TF_VAR_image="us-central1-docker.pkg.dev/immune-routes-staging-example/immune-routes/immune-routes@$digest" \
    "$real_node" --input-type=module <<'JS'
import assert from "node:assert/strict";
const {CASE, TF_VAR_image:image, TF_VAR_project_id:project}=process.env;
const location="projects/"+project+"/locations/us-central1";
const job=location+"/jobs/immune-routes-migrate";
const container={
  image: CASE==="retry"?image:"old", command:["/usr/bin/node"],
  args:["./scripts/migrate.ts",CASE==="wrong-command"?"provision":"release","staging"],
  volumeMounts:[{name:"migration",mountPath:"/migration"}],
};
const task={
  containers:[container],maxRetries:0,
  serviceAccount:CASE==="wrong-role"?"web":"immune-routes-migrate@"+project+".iam.gserviceaccount.com",
  volumes:[{name:"migration",secret:{secret:"immune-routes-migration-url",items:[{path:"url",version:CASE==="wrong-secret"?"latest":CASE==="wrong-pin"?"2":"1"}]}}],
};
const config={name:job,etag:"before",terminalCondition:{state:"CONDITION_SUCCEEDED"},template:{taskCount:1,template:task}};
const calls=[];
let pending;
function complete(result){
  if(!["failed","update"].includes(CASE))return Response.json(result);
  pending=result;
  return Response.json({name:result.name});
}
globalThis.fetch=async (url,options)=>{
  const method=options.method;
  if(pending){
    assert.equal(method,"GET");
    assert.equal(url,"https://run.googleapis.com/v2/"+pending.name);
    calls.push("poll");
    const result=pending;
    pending=undefined;
    return Response.json(result);
  }
  calls.push(method);
  assert.equal(url,"https://run.googleapis.com/v2/"+job+(method==="POST"?":run":""));
  if(method==="GET")return Response.json(config);
  const body=JSON.parse(options.body);
  const operation={name:location+"/operations/"+method,done:true};
  if(method==="PATCH"){
    container.image=image;
    assert.deepEqual(body,config);
    config.etag="after";
    return complete({...operation,response:config});
  }
  assert.deepEqual(body,{etag:config.etag});
  assert.equal(container.image,image);
  if(CASE==="failed")return complete({...operation,error:{message:"private"}});
  return complete({...operation,response:{name:job+"/executions/one",succeededCount:1,taskCount:1,
    template:{containers:[{image:CASE==="wrong-result"?"other":image}]},conditions:[{type:"Completed",state:"CONDITION_SUCCEEDED"}]}});
};
const diagnostics=[];
console.error=(message)=>diagnostics.push(message);
await import(process.env.GITHUB_WORKSPACE+"/scripts/migrate-release.mjs");
assert.ok(!diagnostics.join("").includes("private"));
const success=["retry","update"].includes(CASE);
assert.equal(process.exitCode??0,success?0:1);
assert.deepEqual(calls,CASE==="retry"?["GET","POST"]:["update","failed"].includes(CASE)?["GET","PATCH","poll","GET","POST","poll"]:CASE==="wrong-result"?["GET","PATCH","GET","POST"]:["GET"]);
process.exitCode=0;
JS
done
# Exercise the pre-marker attestation path against a synthetic registry.
mkdir legacy
cat > legacy/gh <<'GH'
#!/usr/bin/env bash
if [[ "$1" == attestation ]]; then
  [[ "$*" == *"--source-digest $INFERRED_SOURCE"* ]] || exit 1
  [[ "$CASE" == inferred ]] || exit 1
  printf '[{"verificationResult":{"signature":{"certificate":{"sourceRepositoryDigest":"%s"}}}}]\n' "$INFERRED_SOURCE"
else
  exec ./gh "$@"
fi
GH
cat > legacy/docker <<'DOCKER'
#!/usr/bin/env bash
[[ "$1" == login && "$DOCKER_CONFIG" == "$TF_DATA_DIR" ]] || exit 1
grep -qx dummy
DOCKER
cat > legacy/skopeo <<'SKOPEO'
#!/usr/bin/env bash
[[ "$1" == inspect && "$*" == *"docker://$VERIFIED_REPOSITORY@$PRIOR_DIGEST" ]] || exit 1
printf 'prior'
SKOPEO
chmod +x legacy/*
PRIOR_DIGEST="sha256:$(printf 'prior' | shasum -a 256 | cut -d' ' -f1)"
export PRIOR_DIGEST REGISTRY=example.invalid VERIFIED_REPOSITORY=example.invalid/verified
export PATH="$work/legacy:$PATH"
check() {
  export CASE="$1" BOOTSTRAP="${4:-false}" ROLLBACK=false
  if [[ "$CASE" == legacy || "$CASE" == rollback ]]; then export ROLLBACK=true; fi
  export REHEARSED_REVISION=immune-routes-old
  if [[ "$CASE" == no-op ]]; then REHEARSED_REVISION=immune-routes-new; fi
  if [[ "$CASE" == superseded ]]; then REHEARSED_REVISION=immune-routes-superseded; fi
  : > "$LOG"
  : > "$GITHUB_STEP_SUMMARY"
  : > "$GITHUB_OUTPUT"
  if [[ "$CASE" == no-op ]]; then echo final; else echo old; fi > current
  result=pass
  bash "$GITHUB_WORKSPACE/scripts/promote.sh" > diagnostics 2>&1 || result=fail
  if grep -Fq tf-marker diagnostics "$GITHUB_OUTPUT" "$GITHUB_STEP_SUMMARY"; then
    echo "Terraform data escaped into public output for $CASE" >&2
    exit 1
  fi
  if [[ "$result" != "$2" || "$(paste -sd ' ' "$LOG")" != "$3" ]]; then
    echo "Unexpected promotion result for $CASE ($result)"
    cat diagnostics "$LOG"
    exit 1
  fi
  case "$CASE" in
    malformed) grep -Fq "Serving revision changed since rehearsal" diagnostics ;;
    failed-final-read) grep -Fq "Terraform show failed" diagnostics ;;
    error-output)
      grep -Fq "Terraform output failed" diagnostics
      grep -Fq "Preview cleanup unconfirmed" diagnostics
      [[ "$(cat current)" == preview ]] ;;
    error-*) grep -Fq "Terraform ${CASE#error-} failed" diagnostics ;;
    fail-preview|broken-plan)
      grep -q "Retired verify-123-1. Traffic remains on immune-routes-old" "$GITHUB_STEP_SUMMARY"
      [[ "$(cat current)" == cleanup ]] ;;
    changed-value|retagged|moved|unsafe)
      grep -q 'Preview cleanup unconfirmed' diagnostics
      [[ "$(cat current)" == preview ]] ;;
  esac
  if [[ "$result" == pass && "$BOOTSTRAP" == false ]]; then
    grep -qx 'revision=immune-routes-new' "$GITHUB_OUTPUT"
  else
    test ! -s "$GITHUB_OUTPUT"
  fi
}
for command in init plan show; do check "error-$command" fail ""; done
check error-apply fail "migrate"
check fail-migration fail ""
check old-unready fail "migrate"
check error-output fail "migrate apply-preview"
check failed-final-read fail "migrate apply-preview preview apply-final"
check malformed fail ""
for failure in wrong-image wrong-project wrong-account extra drift stale create superseded; do check "$failure" fail ""; done
check create pass "apply-final provider" true
INFERRED_SOURCE=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa check inferred pass "migrate apply-preview preview apply-final provider public"
INFERRED_SOURCE=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa check mismatch fail ""
check no-op pass "migrate provider public"
check fail-preview fail "migrate apply-preview preview apply-cleanup"
check broken-plan fail "migrate apply-preview preview apply-cleanup"
check moved fail "migrate apply-preview preview"
check unsafe fail "migrate apply-preview preview"
check changed-value fail "migrate apply-preview preview"
check reordered pass "migrate apply-preview preview apply-final provider public"
check retagged fail "migrate apply-preview preview"
check fail-provider fail "migrate apply-preview preview apply-final provider"
check fail-public fail "migrate apply-preview preview apply-final provider public"
check update pass "migrate apply-preview preview apply-final provider public"
check rollback pass "apply-preview preview apply-final provider public"
TF_VAR_image=example@sha256:8fa6ab4c21c3306769e7edef082d8cf6242fa44f9635f55e140df6848a8ad787
check legacy pass "apply-preview preview apply-final provider public"
check update pass "migrate apply-preview preview apply-final provider public"
