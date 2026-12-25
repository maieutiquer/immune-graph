import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { changedRoots, roots, summary } from "./infra-changes.mjs";

const [mode, base] = process.argv.slice(2);
const selected = mode === "--since" ? changedRoots(base) : roots;

execFileSync("bash", ["scripts/test-cloud-run-drift.sh"], { stdio: "inherit" });

// Isolate provider and backend metadata from any initialized live working copy.
const root = "infrastructure/terraform";
const data = mkdtempSync(join(tmpdir(), "immune-routes-tf-"));
try {
  let workspace = "default";
  /**
   * @param {string} dir
   * @param {...string} args
   */
  function terraform(dir, ...args) {
    execFileSync("terraform", ["-chdir=" + join(data, dir), ...args], {
      stdio: "inherit",
      env: {
        PATH: process.env.PATH,
        HOME: data,
        TF_IN_AUTOMATION: "1",
        TF_WORKSPACE: workspace,
      },
    });
  }
  // Provider tests must never auto-load live tfvars, credentials or state.
  for (const dir of selected) {
    workspace = "default";
    const source = join(root, dir);
    const copy = join(data, dir);
    mkdirSync(copy);
    for (const file of readdirSync(source))
      if (file.endsWith(".tf") || file === ".terraform.lock.hcl")
        copyFileSync(join(source, file), join(copy, file));
    cpSync(join(source, "tests"), join(copy, "tests"), {
      recursive: true,
      filter: (file) => file.endsWith("tests") || file.endsWith(".tftest.hcl"),
    });
    terraform(dir, "fmt", "-check", "-recursive", "-diff");
    terraform(
      dir,
      "init",
      "-backend=false",
      "-input=false",
      "-lockfile=readonly",
    );
    terraform(dir, "validate");
    for (workspace of dir === "neon" ? ["staging", "production"] : ["default"])
      terraform(dir, "test");
  }
} finally {
  rmSync(data, { recursive: true, force: true });
}

if (mode === "--since") {
  const report = summary(base, selected);
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
}
