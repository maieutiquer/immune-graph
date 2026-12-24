// Operator check. Only GET/HEAD, public DNS and optional local metadata.
// Never print response bodies, credentials, alert details or variable values.
import { execFileSync } from "node:child_process";
import { resolveMx, resolveTxt } from "node:dns/promises";
import { readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const repo = "maieutiquer/immune-graph";
const domain = "immuneroutes.org";
const mac = process.argv.includes("--mac");
const command = (name, args) =>
  execFileSync(name, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 20000,
  });
function github(path, filter = ".") {
  const json = command("gh", [
    "api",
    "--hostname",
    "github.com",
    "--method",
    "GET",
    "repos/" + repo + path,
    "--jq",
    filter,
  ]);
  return JSON.parse(json || "null");
}
async function check(label, inspect) {
  try {
    if (await inspect()) {
      console.log("PASS", label);
      return;
    }
    console.error("REVIEW", label);
  } catch {
    console.error("UNKNOWN", label, "(check access, tools or connectivity)");
  }
  process.exitCode = 1;
}
const request = (url, method = "GET") =>
  fetch(url, { method, redirect: "error", signal: AbortSignal.timeout(15000) });
const txt = async (name) =>
  (await resolveTxt(name)).map((parts) => parts.join(""));

console.log(repo, new Date().toISOString());
await check(
  "main requires pull requests, resolved threads, current checks and CodeQL",
  () => {
    const rules = github("/rules/branches/main?per_page=100");
    const rule = (type) => rules.find((r) => r.type === type);
    const status = rule("required_status_checks")?.parameters;
    const actionsApp = 15368; // GitHub Actions integration ID
    const tools = rule("code_scanning")?.parameters.code_scanning_tools;
    const ids = new Set(rules.map((r) => r.ruleset_id));
    return (
      rule("deletion") &&
      rule("non_fast_forward") &&
      rule("pull_request")?.parameters.required_review_thread_resolution &&
      status?.strict_required_status_checks_policy &&
      ["Application", "Terraform", "Image and desktop Chrome"].every((name) =>
        status.required_status_checks.some(
          (c) => c.context === name && c.integration_id === actionsApp,
        ),
      ) &&
      tools?.some(
        (t) =>
          t.tool === "CodeQL" &&
          t.alerts_threshold === "errors" &&
          t.security_alerts_threshold === "medium_or_higher",
      ) &&
      [...ids].every(
        (id) => github("/rulesets/" + id).bypass_actors?.length === 0,
      )
    );
  },
);
await check(
  "Actions allowlist, SHA pinning and read-only token defaults",
  () => {
    const path = "/actions/permissions";
    const policy = github(path);
    const allowed = github(path + "/selected-actions");
    const token = github(path + "/workflow");
    const approval = github(path + "/fork-pr-contributor-approval");
    return (
      policy.enabled &&
      policy.allowed_actions === "selected" &&
      policy.sha_pinning_required &&
      ["first_time_contributors", "all_external_contributors"].includes(
        approval.approval_policy,
      ) &&
      allowed.github_owned_allowed &&
      allowed.verified_allowed === false &&
      allowed.patterns_allowed.toSorted().join() ===
        "google-github-actions/auth@*,pnpm/setup@*" &&
      token.default_workflow_permissions === "read" &&
      token.can_approve_pull_request_reviews === false
    );
  },
);
await check(
  "Dependabot alerts and updates, secret scanning and push protection",
  () => {
    const flags = github("", ".security_and_analysis");
    github("/vulnerability-alerts"); // HTTP 204 when enabled
    return [
      "dependabot_security_updates",
      "secret_scanning",
      "secret_scanning_push_protection",
    ].every((key) => flags[key]?.status === "enabled");
  },
);
await check("CodeQL default setup covers Actions and TypeScript", () => {
  const scan = github("/code-scanning/default-setup");
  return (
    scan.state === "configured" &&
    scan.languages.includes("actions") &&
    scan.languages.includes("javascript-typescript")
  );
});
for (const category of ["dependabot", "code-scanning", "secret-scanning"])
  await check(
    "No open GitHub " + category + " alerts",
    () =>
      github("/" + category + "/alerts?state=open&per_page=1", "length") === 0,
  );
await check(
  "No repository Actions secrets",
  () => github("/actions/secrets", ".total_count") === 0,
);

const identities = [
  "PROJECT_ID",
  "STATE_BUCKET",
  "WORKLOAD_IDENTITY_PROVIDER",
  "DEPLOY_SERVICE_ACCOUNT",
];
const references = new Map();
for (const target of ["staging", "production"]) {
  const production = target === "production";
  const host = production ? domain : "staging." + domain;
  const path = "/environments/" + target;
  await check(target + " main-only deployment and reviewer policy", () => {
    const env = github(path);
    const branches = github(path + "/deployment-branch-policies");
    const [branch] = branches.branch_policies;
    const gate = env.protection_rules.find(
      (r) => r.type === "required_reviewers",
    );
    if (production)
      console.log(
        "INFO production admin bypass",
        env.can_admins_bypass,
        "self-review",
        gate?.prevent_self_review === false,
      );
    return (
      env.deployment_branch_policy?.custom_branch_policies &&
      branches.total_count === 1 &&
      branch.type === "branch" &&
      branch.name === "main" &&
      (production
        ? gate?.reviewers.length === 1 &&
          gate.reviewers[0].reviewer.login === repo.split("/")[0]
        : !gate)
    );
  });
  await check(
    target +
      " deployment variable names, host, region, version references and no Actions secrets",
    () => {
      const vars = github(path + "/variables");
      const value = (name) =>
        vars.variables.find((v) => v.name === "GCP_" + name)?.value;
      references.set(target, identities.map(value));
      return (
        vars.total_count === 9 &&
        value("PUBLIC_HOST") === host &&
        value("REGION") === "us-central1" &&
        identities.every(value) &&
        ["DATABASE", "AUTH", "GOOGLE_OAUTH"].every((key) =>
          /^[1-9]\d*$/.test(value(key + "_SECRET_VERSION")),
        ) &&
        github(path + "/secrets", ".total_count") === 0
      );
    },
  );
  await check(
    host + " HTTPS, anti-framing, MIME and referrer headers",
    async () => {
      const { status, headers } = await request(
        "https://" + host + "/",
        "HEAD",
      );
      return (
        status === 200 &&
        headers
          .get("content-security-policy")
          ?.includes("frame-ancestors 'none'") &&
        headers.get("x-content-type-options") === "nosniff" &&
        headers.get("referrer-policy") === "strict-origin-when-cross-origin"
      );
    },
  );
  const sender = (production ? "auth." : "staging-auth.") + domain;
  await check(sender + " DKIM, SPF and return-path MX present", async () => {
    const bounce = "send." + sender;
    return (
      (await txt("resend._domainkey." + sender)).some((s) =>
        /(?:^|;\s*)p=\S+/.test(s),
      ) &&
      (await txt(bounce)).some((s) => s.startsWith("v=spf1 ")) &&
      (await resolveMx(bounce)).length > 0
    );
  });
  if (mac)
    await check(
      target + " loaded backup job, last exit and recent daily archive",
      () => {
        const label = "org.immuneroutes.recovery." + target;
        const job = command("launchctl", [
          "print",
          "gui/" + process.getuid() + "/" + label,
        ]);
        const dir = join(
          homedir(),
          "Library/Application Support/Immune Graph/Recovery",
          target,
        );
        const latest = readdirSync(dir)
          .filter((f) => /^\d{4}-\d\d-\d\d\.dump\.age$/.test(f))
          .sort()
          .at(-1);
        if (!latest) return false;
        console.log(
          "INFO",
          target,
          "latest daily archive",
          latest.slice(0, 10),
        );
        const file = statSync(join(dir, latest));
        const age = Date.now() - file.mtimeMs;
        return (
          /last exit code = 0\b/.test(job) &&
          file.size > 0 &&
          age >= 0 &&
          age < 36 * 3600000
        );
      },
    );
}
await check(
  "Separate project, state bucket and deploy identities",
  () =>
    references.size === 2 &&
    references
      .get("staging")
      .every(
        (v, i) =>
          v &&
          references.get("production")[i] &&
          v !== references.get("production")[i],
      ),
);
await check("Registrar transfer lock", async () => {
  const response = await request(
    "https://rdap.publicinterestregistry.org/rdap/domain/" + domain,
  );
  const record = await response.json();
  console.log(
    "INFO registry DNSSEC delegation signed",
    record.secureDNS?.delegationSigned ?? "unknown",
  );
  return record.status.includes("client transfer prohibited");
});
await check("Root DMARC policy published", async () => {
  const records = (await txt("_dmarc." + domain)).filter((s) =>
    s.startsWith("v=DMARC1;"),
  );
  const policy = records[0]?.match(
    /;\s*p=(none|quarantine|reject)\s*(?:;|$)/,
  )?.[1];
  console.log("INFO root DMARC", policy ?? "unknown");
  return records.length === 1 && Boolean(policy);
});
console.log(
  "Manual provider checks" +
    (mac ? "" : " and Mac backups") +
    " still need review in HOSTING.md.",
);
