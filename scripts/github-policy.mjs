import { object, objects, text } from "./json.mjs";

/** @param {Record<string, unknown>[]} rules */
export function mainRulesMatch(rules) {
  /** @param {string} type */
  const rule = (type) => rules.find((r) => r.type === type);
  // A missing policy is actionable drift. Throw only if a present rule
  // is unreadable, so the operator distinguishes REVIEW from UNKNOWN.
  const statusRule = rule("required_status_checks");
  const pullRule = rule("pull_request");
  const scanningRule = rule("code_scanning");
  if (!statusRule || !pullRule || !scanningRule) return false;
  const status = object(statusRule.parameters);
  const checks = objects(status.required_status_checks);
  const pull = object(pullRule.parameters);
  const actionsApp = 15368; // GitHub Actions integration ID
  const tools = objects(object(scanningRule.parameters).code_scanning_tools);
  return (
    !!rule("deletion") &&
    !!rule("required_linear_history") &&
    Array.isArray(pull.allowed_merge_methods) &&
    pull.allowed_merge_methods.length === 1 &&
    pull.allowed_merge_methods[0] === "rebase" &&
    !!rule("non_fast_forward") &&
    pull.required_review_thread_resolution === true &&
    pull.require_extra_approval_for_unattributed_changes === true &&
    status.strict_required_status_checks_policy === false &&
    ["Application", "Terraform", "Image and desktop Chrome"].every((name) =>
      checks.some((c) => c.context === name && c.integration_id === actionsApp),
    ) &&
    tools.some(
      (t) =>
        t.tool === "CodeQL" &&
        t.alerts_threshold === "errors" &&
        t.security_alerts_threshold === "medium_or_higher",
    )
  );
}

const identities = [
  "PROJECT_ID",
  "STATE_BUCKET",
  "WORKLOAD_IDENTITY_PROVIDER",
  "DEPLOY_SERVICE_ACCOUNT",
];

/**
 * @param {unknown} response
 * @param {string} host
 */
export function deploymentIdentities(response, host) {
  const vars = object(response);
  const variables = objects(vars.variables);
  /** @param {string} name */
  const value = (name) => {
    const variable = variables.find((v) => v.name === "GCP_" + name);
    if (!variable) return "";
    const { value } = variable;
    return typeof value === "string" && !value.trim() ? "" : text(value);
  };
  const ids = identities.map(value);
  if (
    vars.total_count === 10 &&
    value("PUBLIC_HOST") === host &&
    value("REGION") === "us-central1" &&
    ids.every(Boolean) &&
    ["DATABASE", "MIGRATION", "AUTH", "GOOGLE_OAUTH"].every((key) =>
      /^[1-9]\d*$/.test(value(key + "_SECRET_VERSION")),
    )
  )
    return ids;
}
