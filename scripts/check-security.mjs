// Operator check. Only GET/HEAD, public DNS and optional local metadata.
// Never print response bodies, credentials, alert details or variable values.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  resolve4,
  resolve6,
  resolveCaa,
  resolveCname,
  resolveMx,
  resolveTxt,
} from "node:dns/promises";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { deploymentIdentities, mainRulesMatch } from "./github-policy.mjs";
import { object, objects } from "./json.mjs";

const repo = "maieutiquer/immune-routes";
const domain = "immuneroutes.org";
const mac = process.argv.includes("--mac");
const publicOnly = process.argv.includes("--public");
if (mac && publicOnly) throw new Error("Choose --public or --mac.");
/**
 * @param {string} name
 * @param {string[]} args
 */
const command = (name, args) =>
  execFileSync(name, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 20000,
  });
/** @param {string} path */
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
/**
 * @param {string} label
 * @param {() => boolean | undefined | Promise<boolean | undefined>} inspect
 */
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
// No operator credentials in Actions. Only public, read-only endpoints below.
/** @param {string} path */
async function metadata(path) {
  if (!publicOnly) return github(path);
  const url = "https://api.github.com/repos/" + repo + path;
  let response = await fetch(url, {
    headers: process.env.GH_TOKEN
      ? { Authorization: "Bearer " + process.env.GH_TOKEN }
      : {},
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  // Some public endpoints reject a restricted Actions installation token.
  if ([403, 404].includes(response.status) && process.env.GH_TOKEN)
    response = await request(url);
  if (!response.ok) throw new Error("Could not read GitHub policy");
  return response.json();
}
/** @param {string} url */
const request = (url, method = "GET") =>
  fetch(url, { method, redirect: "error", signal: AbortSignal.timeout(15000) });
/** @param {string} name */
const txt = async (name) =>
  (await resolveTxt(name)).map((parts) => parts.join(""));

console.log(
  repo,
  new Date().toISOString(),
  publicOnly ? "public checks" : "operator checks",
);
await check(
  "main requires pull requests, resolved threads, CI and CodeQL without mandatory branch updates",
  async () => {
    const rules = objects(await metadata("/rules/branches/main?per_page=100"));
    const ids = new Set(rules.map((r) => r.ruleset_id));
    return (
      mainRulesMatch(rules) &&
      (publicOnly ||
        [...ids].every(
          (id) =>
            typeof id === "number" &&
            Number.isSafeInteger(id) &&
            objects(github("/rulesets/" + id).bypass_actors).length === 0,
        ))
    );
  },
);
if (!publicOnly) {
  await check(
    "Private vulnerability reporting enabled",
    () => github("/private-vulnerability-reporting").enabled === true,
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
        github(path + "/artifact-and-log-retention").days <= 90 &&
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
  for (const file of ["ci.yml", "availability.yml"])
    await check(
      file + " scheduled workflow enabled",
      () => github("/actions/workflows/" + file).state === "active",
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
        github("/" + category + "/alerts?state=open&per_page=1", "length") ===
        0,
    );
  await check(
    "No repository Actions secrets",
    () => github("/actions/secrets", ".total_count") === 0,
  );
}

// Pin the public answers without copying ownership tokens into source.
/** @param {string} text */
const fingerprint = (text) => createHash("sha256").update(text).digest("hex");
/** @type {Record<string, string>} */
const dkim = {
  staging: "93f1b74eda40dd6bb9bbf2a6f7589ef9f9aae3546c2b52ee22a4ef5f16c5ec23",
  production:
    "a8ea1e3e4fc476e00bfab401f63c8cc92a9a7d9daa45322038cb3f7316e12cd8",
};
await check(
  "Apex certificate issuance restricted to managed issuers with no wildcards",
  async () => {
    const records = await resolveCaa(domain);
    return (
      records.length === 3 &&
      records.every((record) => record.critical === 0) &&
      records.some((record) => record.issue === "pki.goog") &&
      records.some((record) => record.issue === "letsencrypt.org") &&
      records.some((record) => record.issuewild === ";")
    );
  },
);

await check("Cloud Run routing and Google domain ownership", async () => {
  const octets = [32, 34, 36, 38];
  return (
    (await resolve4(domain)).sort().join() ===
      octets.map((n) => "216.239." + n + ".21").join() &&
    (await resolve6(domain)).sort().join() ===
      octets.map((n) => "2001:4860:4802:" + n + "::15").join() &&
    (await resolveCname("www." + domain)).join() === "ghs.googlehosted.com" &&
    (await resolveCname("staging." + domain)).join() ===
      "ghs.googlehosted.com" &&
    (await txt(domain)).some(
      (record) =>
        fingerprint(record) ===
        "88f93effe8c3cca63ae58e0a2f96193a41dc80a19edbaa302dbcbeb4175a5459",
    )
  );
});

// NXDOMAIN and a signed empty answer are both expected. Timeouts, SERVFAIL
// and other resolver errors must not be mistaken for absence.
/**
 * @param {(name: string) => Promise<string[]>} lookup
 * @param {string} name
 */
async function optionalRecords(lookup, name) {
  try {
    return await lookup(name);
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOTFOUND" || error.code === "ENODATA")
    )
      return [];
    throw error;
  }
}

await check(
  "Undefined subdomains have no wildcard web destination",
  async () => {
    const unused = `check-${Date.now()}.${domain}`;
    const results = await Promise.all(
      [resolve4, resolve6, resolveCname].map((lookup) =>
        optionalRecords(lookup, unused),
      ),
    );
    return results.every((records) => records.length === 0);
  },
);

// Cloud Run upgrades HTTP on the same host before the app canonicalizes HTTPS.
for (const protocol of ["https", "http"]) {
  await check(`${protocol} apex shared links redirect safely`, async () => {
    const path = "/?step=3&view=anatomy";
    const response = await fetch(`${protocol}://${domain}${path}`, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    const location = response.headers.get("location");
    if (protocol === "http")
      return (
        [301, 302, 307, 308].includes(response.status) &&
        location === `https://${domain}${path}`
      );
    return (
      response.status === 308 &&
      location === `https://www.${domain}${path}` &&
      response.headers.get("strict-transport-security") === "max-age=31536000"
    );
  });
}

await check("Root SPF authorizes no senders", async () => {
  const records = (await txt(domain)).filter((s) => /^v=spf1\b/i.test(s));
  return records.length === 1 && records[0] === "v=spf1 -all";
});

/** @type {Map<string, string[]>} */
const references = new Map();
for (const target of ["staging", "production"]) {
  const production = target === "production";
  const host = production ? "www." + domain : "staging." + domain;
  await check(
    host + " private reporting contact valid for at least 14 days",
    async () => {
      const result = await request(
        "https://" + host + "/.well-known/security.txt",
      );
      if (
        result.status !== 200 ||
        !/^text\/plain; charset=utf-8$/i.test(
          result.headers.get("content-type") ?? "",
        )
      )
        return false;
      const body = await result.text();
      const expiry = /^Expires: (\S+)$/m.exec(body);
      if (!expiry || !(Date.parse(expiry[1]) > Date.now() + 14 * 86400000))
        return false;
      const expected =
        "https://github.com/" + repo + "/security/advisories/new";
      const lines = body.split(/\r?\n/);
      // The preceding production revision linked directly during rollout.
      if (lines.includes("Contact: " + expected)) return true;
      const contact = "https://" + host + "/repository/security";
      if (!lines.includes("Contact: " + contact)) return false;
      const target = await fetch(contact, {
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      });
      return (
        target.status === 302 && target.headers.get("location") === expected
      );
    },
  );
  const path = "/environments/" + target;
  await check(
    target + " main-only deployment and reviewer policy",
    async () => {
      const env = await metadata(path);
      const branches = await metadata(path + "/deployment-branch-policies");
      const [branch] = branches.branch_policies;
      const protections = env.protection_rules;
      if (!Array.isArray(protections))
        throw new Error("Missing deployment protections");
      const gate = protections.find(
        (r) => object(r).type === "required_reviewers",
      );
      return (
        env.deployment_branch_policy?.custom_branch_policies &&
        branches.total_count === 1 &&
        branch.type === "branch" &&
        branch.name === "main" &&
        (production
          ? env.can_admins_bypass === false &&
            gate?.prevent_self_review === false &&
            gate.reviewers.length === 1 &&
            gate.reviewers[0].type === "User" &&
            gate.reviewers[0].reviewer.login === repo.split("/")[0]
          : !gate)
      );
    },
  );
  if (!publicOnly)
    await check(
      target +
        " deployment variable names, host, region, version references and no Actions secrets",
      () => {
        const ids = deploymentIdentities(github(path + "/variables"), host);
        if (!ids) return false;
        references.set(target, ids);
        return github(path + "/secrets", ".total_count") === 0;
      },
    );
  await check(
    host + " HTTPS, HSTS, anti-framing, MIME and referrer headers",
    async () => {
      const { status, headers } = await request(
        "https://" + host + "/",
        "HEAD",
      );
      return (
        status === 200 &&
        headers.get("strict-transport-security") === "max-age=31536000" &&
        headers
          .get("content-security-policy")
          ?.includes("frame-ancestors 'none'") &&
        headers.get("x-content-type-options") === "nosniff" &&
        headers.get("referrer-policy") === "strict-origin-when-cross-origin"
      );
    },
  );
  const sender = (production ? "auth." : "staging-auth.") + domain;
  await check(sender + " pinned DKIM, Resend CNAMEs, SPF and MX", async () => {
    const bounce = "send." + sender;
    return (
      (await txt("resend._domainkey." + sender)).map(fingerprint).join() ===
        dkim[target] &&
      (await resolveCname(bounce)).join() === "send.forge.rmta.net" &&
      (await resolveCname("rsend." + sender)).join() ===
        "rsend-euw1.forge.rmta.net" &&
      (await txt(bounce)).some((s) => s.startsWith("v=spf1 ")) &&
      (await resolveMx(bounce)).length > 0
    );
  });
  if (mac)
    await check(
      target + " loaded backup job, last exit and recent daily iCloud upload",
      () => {
        if (!process.getuid) throw new Error("Expected a macOS user ID");
        const label = "org.immuneroutes.recovery." + target;
        const job = command("launchctl", [
          "print",
          "gui/" + process.getuid() + "/" + label,
        ]);
        const dir = join(
          homedir(),
          "Library/Application Support/Immune Routes/Recovery",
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
        const receipt = join(dir, "icloud.verified");
        const age = Date.now() - file.mtimeMs;
        return (
          ["backup.sh", "export.sh"].every((name) =>
            readFileSync(join(dir, "..", name)).equals(
              readFileSync(join("scripts/recovery", name)),
            ),
          ) &&
          readFileSync(join(dir, "..", "postgres.image"), "utf8").replace(
            /\n+$/,
            "",
          ) ===
            readFileSync("compose.yaml", "utf8").match(
              /^ +image: (postgres:19-alpine@sha256:[a-f0-9]{64})$/m,
            )?.[1] &&
          /last exit code = 0\b/.test(job) &&
          readFileSync(receipt, "utf8").trim() === latest &&
          statSync(receipt).mtimeMs >= file.mtimeMs &&
          file.size > 0 &&
          age >= 0 &&
          age < 36 * 3600000
        );
      },
    );
}
if (mac) {
  await check(
    "Dependency reviewer is disabled or loaded with the reviewed scripts",
    () => {
      if (!process.getuid) throw new Error("Expected a macOS user ID");
      const label = "org.immuneroutes.dependabot";
      const installed = existsSync(
        join(homedir(), "Library/LaunchAgents", label + ".plist"),
      );
      const loaded = command("launchctl", ["list"])
        .split("\n")
        .some((line) => line.split(/\s+/).at(-1) === label);
      if (!installed || !loaded) return !installed && !loaded;
      const dir = join(
        homedir(),
        "Library/Application Support/Immune Routes/Dependabot",
      );
      const job = command("launchctl", [
        "print",
        "gui/" + process.getuid() + "/" + label,
      ]);
      const args = job.split("\n").map((line) => line.trim());
      const script = args.indexOf(join(dir, "dependabot.mjs"));
      return (
        script !== -1 &&
        args[script + 1] === "--merge" &&
        [
          "dependabot",
          "dependabot-policy",
          "dependabot-pnpm",
          "dependabot-review",
          "github-policy",
          "json",
        ].every((name) => {
          const file = name + ".mjs";
          return readFileSync(join(dir, file)).equals(
            readFileSync(join("scripts", file)),
          );
        })
      );
    },
  );
}
if (!publicOnly)
  await check("Separate project, state bucket and deploy identities", () => {
    const staging = references.get("staging");
    const production = references.get("production");
    return (
      staging !== undefined &&
      production !== undefined &&
      staging.every((v, i) => v !== production[i])
    );
  });
await check(
  "Registrar transfer lock and signed DNSSEC delegation",
  async () => {
    const response = await request(
      "https://rdap.publicinterestregistry.org/rdap/domain/" + domain,
    );
    const record = await response.json();
    console.log(
      "INFO registry DNSSEC delegation signed",
      record.secureDNS?.delegationSigned ?? "unknown",
    );
    return (
      record.status.includes("client transfer prohibited") &&
      record.secureDNS?.delegationSigned === true
    );
  },
);
await check(
  "DMARC requests rejection for root and subdomains without sender overrides",
  async () => {
    const records = (await txt("_dmarc." + domain)).filter((s) =>
      s.startsWith("v=DMARC1;"),
    );
    const overrides = await Promise.all(
      ["auth", "staging-auth"].map((host) =>
        optionalRecords(txt, `_dmarc.${host}.${domain}`),
      ),
    );
    return (
      records.length === 1 &&
      records[0] === "v=DMARC1; p=reject; sp=reject;" &&
      overrides.every((answers) => !answers.some((s) => /^v=DMARC1;/i.test(s)))
    );
  },
);
console.log("Scope and remaining provider checks are listed in HOSTING.md.");
