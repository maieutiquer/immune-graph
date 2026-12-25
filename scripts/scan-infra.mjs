// Only tracked infrastructure source goes to Trivy. Never mount the checkout,
// which can contain operator credentials, Terraform variables and live state.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const read = (command, ...args) =>
  execFileSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
const scanner = read(
  "docker",
  "compose",
  "--file=.github/compose.yaml",
  "config",
  "--images",
  "trivy",
).trim();
assert.match(scanner, /^aquasec\/trivy:\d+\.\d+\.\d+@sha256:[a-f0-9]{64}$/);

const sources = read(
  "git",
  "ls-files",
  "-z",
  "--",
  "Dockerfile",
  ":(glob)infrastructure/terraform/**/*.tf",
)
  .split("\0")
  .filter(Boolean);
const work = mkdtempSync(join(tmpdir(), "immune-routes-infra-"));
try {
  for (const file of sources) {
    assert.ok(lstatSync(file).isFile() && realpathSync(file) === resolve(file));
    const target = join(work, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
  }

  assert.ok(
    process.getuid && process.getgid,
    "Expected POSIX user and group IDs",
  );
  // An empty cache and disabled downloads select the pinned binary's embedded checks.
  const { Results } = JSON.parse(
    read(
      "docker",
      "run",
      "--rm",
      "--network=none",
      "--read-only",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--user=" + process.getuid() + ":" + process.getgid(),
      "--tmpfs=/tmp:rw,noexec,nosuid,size=256m",
      "--volume=" + work + ":/src:ro",
      scanner,
      "config",
      "--cache-dir=/tmp",
      "--disable-telemetry",
      "--skip-version-check",
      "--skip-check-update",
      "--misconfig-scanners=dockerfile,terraform",
      "--format=json",
      "/src",
    ),
  );
  // An empty or partial scan shouldn't count as a clean report.
  const targets = [
    "Dockerfile",
    ...["bootstrap", "service", "neon"].map(
      (root) => "infrastructure/terraform/" + root,
    ),
  ];
  for (const target of targets)
    assert.ok(
      Results.some(
        (r) => r.Target === target && r.MisconfSummary?.Successes > 0,
      ),
      "Missing infrastructure checks for " + target,
    );
  const findings = Results.flatMap((result) =>
    (result.Misconfigurations ?? []).map((issue) => ({
      source: result.Target,
      check: issue.ID,
      severity: issue.Severity,
      title: issue.Title,
    })),
  );
  console.table(findings);
  assert.ok(
    findings.every((issue) => issue.severity === "LOW"),
    "Resolve MEDIUM, HIGH, CRITICAL or unclassified infrastructure findings",
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}
