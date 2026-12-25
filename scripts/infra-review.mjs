import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

import {
  changedRoots,
  git,
  reviewTargets,
  roots,
  terraformSources,
} from "./infra-changes.mjs";

/** @param {string} revision */
function checkMain(revision) {
  const latest = git(
    "ls-remote",
    "--exit-code",
    "origin",
    "refs/heads/main",
  ).split("\t")[0];
  if (
    latest !== revision ||
    git("rev-parse", "HEAD") !== revision ||
    git("status", "--porcelain")
  ) {
    throw new Error("Use a clean operator checkout at current origin/main.");
  }
}

/** @param {string} path */
function requireFile(path) {
  const file = statSync(path);
  if (!file.isFile() || !file.size)
    throw new Error(`Missing operator file: ${path}`);
}

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} env
 */
function run(cmd, args, env) {
  const result = spawnSync(cmd, args, { stdio: "inherit", env });
  if (result.error) throw result.error;
  if (result.status === null) throw new Error(`${cmd} interrupted`);
  return result.status;
}

/** @param {string} target */
async function confirm(target) {
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    const phrase = "apply " + target;
    prompt.once("SIGINT", () => prompt.close());
    process.stdout.write(
      `Type "${phrase}" to apply this plan, or Enter to cancel: `,
    );
    for await (const line of prompt) return line === phrase;
    return false;
  } finally {
    prompt.close();
  }
}

/**
 * @param {string} base
 * @param {string} target
 * @param {(target: string) => boolean | Promise<boolean>} approve
 */
export async function review(base, target, approve) {
  const drift = base === "--drift";
  if (
    process.env.CI ||
    !reviewTargets(drift ? roots : changedRoots(base)).includes(target)
  )
    throw new Error("Choose a changed operator target outside CI.");
  const revision = git("rev-parse", "HEAD");
  checkMain(revision);
  terraformSources();
  const [root, workspace = "default"] = target.split("/");
  const dir = join("infrastructure/terraform", root);
  const state =
    workspace === "default" ? dir : join(dir, "terraform.tfstate.d", workspace);
  requireFile(join(state, "terraform.tfstate"));

  // Never inherit Terraform CLI flags, debug logs or another provider's credentials.
  const { PATH, HOME, GITHUB_TOKEN, NEON_API_KEY, TF_VAR_org_id } = process.env;
  const env = { PATH, HOME, TF_WORKSPACE: workspace, TF_IN_AUTOMATION: "1" };
  if (root === "porkbun") {
    const status = run("bash", ["scripts/porkbun-plan.sh"], env);
    if (status === 2 && drift) throw new Error("DNS drift found.");
    if (status === 2)
      console.log("DNS differences found. This workflow has read-only access.");
    else if (status !== 0) throw new Error("DNS plan failed.");
    return;
  }
  const vars = [];
  if (root === "github") {
    requireFile(join(dir, "terraform.tfvars"));
    if (!GITHUB_TOKEN)
      throw new Error("Set GITHUB_TOKEN for the GitHub provider.");
    Object.assign(env, { GITHUB_TOKEN });
  } else if (root === "neon") {
    if (!NEON_API_KEY || !TF_VAR_org_id)
      throw new Error("Set NEON_API_KEY and TF_VAR_org_id.");
    Object.assign(env, { NEON_API_KEY, TF_VAR_org_id });
  } else if (root === "bootstrap") {
    requireFile(join(dir, workspace + ".tfvars"));
    vars.push(`-var-file=${workspace}.tfvars`);
  } else throw new Error("Unsupported operator target.");

  const scratch = mkdtempSync(join(tmpdir(), "immune-routes-review-"));
  const plan = join(scratch, "review.tfplan");
  /** @param {...string} args */
  function terraform(...args) {
    return run("terraform", ["-chdir=" + dir, ...args], {
      ...env,
      TF_DATA_DIR: join(scratch, "data"),
    });
  }
  try {
    console.log(`Reviewing ${target} at ${revision}`);
    if (terraform("init", "-input=false", "-lockfile=readonly"))
      throw new Error("Terraform init failed.");
    const status = terraform(
      "plan",
      "-input=false",
      "-detailed-exitcode",
      "-out=" + plan,
      ...vars,
    );
    if (status === 0) return;
    if (status !== 2) throw new Error("Plan failed.");
    if (drift) throw new Error("Drift found. No changes applied.");
    if (!(await approve(target))) {
      console.log("Cancelled. No changes applied.");
      return;
    }
    checkMain(revision);
    if (terraform("apply", "-input=false", plan))
      throw new Error("Apply failed. Check state before retrying.");
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  if (
    !process.stdin.isTTY ||
    !process.stdout.isTTY ||
    process.argv.length !== 4
  )
    throw new Error(
      "Run pnpm infra:review <base-sha|--drift> <target> in an interactive terminal.",
    );
  await review(process.argv[2], process.argv[3], confirm);
}
