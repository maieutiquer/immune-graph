# Compare configuration only. The Google provider models env as a set
# and build_info as read-only metadata attached to the container image.
def config:
  {ingress, invoker_iam_disabled, scaling, template, traffic,
   labels, annotations, effective_labels, effective_annotations, custom_audiences}
  | (.labels, .annotations, .effective_labels, .effective_annotations) //= {}
  | .custom_audiences //= []
  | .custom_audiences |= sort
  # After creation, refresh can return empty collections for unset fields.
  # Preserve command and argument order and every nonempty map entry.
  | .template[]? |= (
      (.annotations, .labels) //= {}
      | .containers[]? |= (
          (.args, .command, .depends_on) //= []
          | del(.build_info)
          | (.env | arrays) |= sort));

# Report schema paths only. Never print environment values or map keys.
def differences($a; $b):
  if $a == $b then empty
  elif ($a | type) == "object" and ($b | type) == "object" then
    (($a + $b) | keys[]) as $key
    | if $key == "limits" or $key == "labels" or $key == "annotations"
         or $key == "effective_labels" or $key == "effective_annotations"
      then select($a[$key] != $b[$key]) | [$key]
      elif ($a | has($key)) != ($b | has($key)) then [$key]
      else [$key] + differences($a[$key]; $b[$key]) end
  elif ($a | type) == "array" and ($b | type) == "array" and ($a | length) == ($b | length) then
    range($a | length) as $i | differences($a[$i]; $b[$i])
  else [] end;

# On the final plan the only expected service change is traffic. Compare
# the tested configuration using the same provider semantics as drift checks.
def changes:
  if $ARGS.named.phase == "promote" then
    [.resource_changes[] | select(.address == "google_cloud_run_v2_service.app")]
    | if length != 1 then error("Missing promotion target") else .[0].change end
    | del(.before.traffic, .after.traffic)
    # The provider may recompute the full metadata maps on a traffic update.
    # Only skip maps explicitly unknown in the plan. Always check refresh
    # drift and the configured keys, which are separate provider attributes.
    | reduce ("effective_labels", "effective_annotations") as $key (.;
        if .after_unknown[$key] == true then del(.before[$key], .after[$key])
        else . end)
  else
    .resource_drift[]? | select(.type == "google_cloud_run_v2_service") | .change
  end;

[changes
 | if .actions == ["delete"] then "service deleted"
   else differences(.before | config; .after | config) | join(".") end]
| unique
| if length == 0 then true
  else error("Cloud Run drift in " + join(", ")) end
