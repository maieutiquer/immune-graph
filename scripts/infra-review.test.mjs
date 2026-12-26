import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  changedRoots,
  git,
  summary,
  terraformSources,
} from "./infra-changes.mjs";
import { review } from "./infra-review.mjs";

/** @param {import("node:test").TestContext} t */
function fixture(t) {
  const cwd = process.cwd();
  const env = process.env;
  const dir = mkdtempSync(join(tmpdir(), "ir-review-test-"));
  t.after(() => {
    process.chdir(cwd);
    process.env = env;
    rmSync(dir, { recursive: true, force: true });
  });
  process.chdir(dir);
  process.env = {
    HOME: dir,
    PATH: dir + ":" + env.PATH,
    GITHUB_TOKEN: "fixture",
    TF_CLI_ARGS: "-auto-approve",
  };
  git("init", "--quiet", "-b", "main");
  git("config", "user.name", "Operator");
  git("config", "user.email", "test@example.org");
  git("remote", "add", "origin", ".");
  writeFileSync(
    ".gitignore",
    "/terraform\ncalls\nstatus\n*.tfstate\n*.tfvars\n",
  );
  const path = "infrastructure/terraform/";
  for (const root of ["bootstrap", "github", "porkbun", "service", "neon"])
    mkdirSync(path + root, { recursive: true });
  writeFileSync(path + "github/old.tf", "");
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  rmSync(path + "github/old.tf");
  writeFileSync(path + "bootstrap/.terraform.lock.hcl", "");
  mkdirSync(path + "neon/tests");
  writeFileSync(path + "neon/tests/main.tftest.hcl", "");
  writeFileSync(path + "service/service.tf", "");
  writeFileSync(path + "porkbun/records.tf", "");
  mkdirSync("scripts");
  writeFileSync("scripts/porkbun-plan.sh", "echo dns >> calls; exit 2");
  git("add", "-A");
  git("commit", "-qm", "changes");
  writeFileSync(path + "github/terraform.tfstate", "existing");
  writeFileSync(path + "github/terraform.tfvars", "existing");
  writeFileSync(path + "porkbun/terraform.tfstate", "existing");
  writeFileSync("status", "2");
  writeFileSync(
    "terraform",
    `#!/bin/sh
set -e
test -z "$TF_CLI_ARGS"
echo "$TF_WORKSPACE $*" >> calls
if [ "$2" = plan ]; then
  touch "\${5#-out=}"
  exit "$(cat status)"
fi
if [ "$2" = apply ]; then test -f "$4"; fi
`,
    { mode: 0o700 },
  );
  return base;
}

const calls = () => readFileSync("calls", "utf8");

await test("both installers check the checkout before touching a job", (t) => {
  const root = process.cwd();
  fixture(t);
  delete process.env.CI;
  writeFileSync("uname", "#!/bin/sh\necho Darwin\n", { mode: 0o700 });
  writeFileSync("scripts/check-install-source.sh", "exit 37\n");
  for (const [file, ...args] of [
    ["scripts/setup-dependabot.sh", "enable"],
    ["scripts/recovery/setup.sh", "staging", "enable"],
    ["scripts/recovery/setup.sh", "production", "prepare"],
  ]) {
    const result = spawnSync("bash", [join(root, file), ...args], {
      stdio: "ignore",
    });
    assert.equal(result.status, 37);
    assert.ok(!existsSync("Library"));
  }
});

await test("scheduled tools install only from a clean fetched main", (t) => {
  const script = join(process.cwd(), "scripts/check-install-source.sh");
  const base = fixture(t);
  const check = () => spawnSync("bash", [script], { stdio: "ignore" }).status;
  assert.notEqual(check(), 0);
  git("update-ref", "refs/remotes/origin/main", base);
  assert.notEqual(check(), 0);
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  assert.equal(check(), 0);
  writeFileSync("untracked", "new");
  assert.notEqual(check(), 0);
  rmSync("untracked");
  writeFileSync("scripts/porkbun-plan.sh", "changed");
  assert.notEqual(check(), 0);
  git("add", "scripts/porkbun-plan.sh");
  assert.notEqual(check(), 0);
});

await test("detect deletions and locks, exclude test files and leave service to Deploy", async (t) => {
  const base = fixture(t);
  const roots = changedRoots(base);
  assert.deepEqual(roots, ["bootstrap", "service", "github", "porkbun"]);
  const report = summary(base, roots);
  assert.match(report, /bootstrap\/staging/);
  assert.match(report, /bootstrap\/production/);
  assert.doesNotMatch(report, /infra:review \w+ service/);
  assert.throws(() => changedRoots("--all"));
  assert.deepEqual(changedRoots(git("rev-parse", "HEAD")), []);
  await assert.rejects(
    review(base, "service", assert.fail),
    /changed operator/,
  );
  await assert.rejects(
    review(base, "bootstrap/staging", assert.fail),
    /ENOENT/,
  );
  process.env.CI = "true";
  await assert.rejects(review(base, "github", assert.fail), /outside CI/);
  delete process.env.CI;
  await review(base, "porkbun", assert.fail);
  assert.equal(calls(), "dns\n");
});

await test("only apply the exact approved plan and remove it", async (t) => {
  const base = fixture(t);
  await review(base, "github", (target) => target === "github");
  const log = calls();
  const plan = log.match(/-out=(.+)/)?.[1];
  assert.ok(plan);
  assert.ok(
    log.endsWith(
      `default -chdir=infrastructure/terraform/github apply -input=false ${plan}\n`,
    ),
  );
  assert.equal(existsSync(plan), false);
});

await test("no-op, failure, cancellation and stale main never apply", async (t) => {
  const base = fixture(t);
  writeFileSync("status", "0");
  await review(base, "github", assert.fail);
  writeFileSync("status", "1");
  await assert.rejects(review(base, "github", assert.fail), /Plan failed/);
  writeFileSync("status", "2");
  await review(base, "github", () => false);
  await assert.rejects(
    review(base, "github", () => {
      git("commit", "--allow-empty", "-qm", "new main");
      return true;
    }),
    /current origin/,
  );
  assert.doesNotMatch(calls(), / apply /);
  for (const [, plan] of calls().matchAll(/-out=(.+)/g))
    assert.equal(existsSync(plan), false);
});

await test("bootstrap pairs each existing workspace with its own inputs", async (t) => {
  const base = fixture(t);
  const dir = "infrastructure/terraform/bootstrap";
  for (const workspace of ["staging", "production"]) {
    const state = join(dir, "terraform.tfstate.d", workspace);
    mkdirSync(state, { recursive: true });
    writeFileSync(join(state, "terraform.tfstate"), "existing");
    writeFileSync(join(dir, workspace + ".tfvars"), "existing");
    await review(base, "bootstrap/" + workspace, () => false);
    assert.ok(
      calls()
        .split("\n")
        .some(
          (line) =>
            line.startsWith(`${workspace} -chdir=${dir} plan `) &&
            line.endsWith(`-var-file=${workspace}.tfvars`),
        ),
    );
  }
  assert.doesNotMatch(calls(), / apply /);
});

await test("drift-only review accepts an unchanged target and never asks to apply", async (t) => {
  fixture(t);
  await assert.rejects(review("--drift", "github", assert.fail), /Drift found/);
  await assert.rejects(review("--drift", "porkbun", assert.fail), /DNS drift/);
  writeFileSync("status", "0");
  await review("--drift", "github", assert.fail);
  assert.doesNotMatch(calls(), / apply /);
});

await test("both checks reject unsupported Terraform sources without copying private inputs", (t) => {
  fixture(t);
  const dir = "infrastructure/terraform/";
  assert.deepEqual(
    terraformSources().map((file) => file.slice(dir.length)),
    [
      "bootstrap/.terraform.lock.hcl",
      "neon/tests/main.tftest.hcl",
      "porkbun/records.tf",
      "service/service.tf",
    ],
  );
  mkdirSync(dir + "other");
  for (const path of [
    "other/main.tf",
    "service/main.tf.json",
    "service/override.tf",
    "github/main_override.tf",
    "service/link.tf",
    "service/secret.auto.tfvars",
  ]) {
    const file = dir + path;
    if (path.endsWith("link.tf")) symlinkSync("service.tf", file);
    else writeFileSync(file, "");
    git("add", "-f", file);
    assert.throws(terraformSources, /Unsupported Terraform/);
    git("rm", "-fq", file);
  }
});
