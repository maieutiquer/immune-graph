// Scan an OCI archive, or a previously pulled rollback (--docker IMAGE).
// No registry credentials, Docker socket or repository files enter the scanner.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { object, objects } from "./json.mjs";
import { addRuntime } from "./runtime-inventory.mjs";
import { checkBuild, imageFindings } from "./scan-report.mjs";

const args = process.argv.slice(2);
const rollback = args[0] === "--docker";
if (rollback) args.shift();
assert.equal(
  args.length,
  2,
  "Usage: scan-image.mjs [ARCHIVE | --docker IMAGE] OUTPUT.spdx.json",
);
const [input, output] = args;
/** @param {...string} argv */
const docker = (...argv) =>
  execFileSync("docker", argv, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "inherit"],
  });
const scanner = docker(
  "compose",
  "--file=.github/compose.yaml",
  "config",
  "--images",
  "trivy",
).trim();
assert.match(scanner, /^aquasec\/trivy:\d+\.\d+\.\d+@sha256:[a-f0-9]{64}$/);

const work = mkdtempSync(join(tmpdir(), "immune-routes-scan-"));
try {
  const archive = rollback ? join(work, "image.tar") : resolve(input);
  if (rollback) docker("image", "save", "-o", archive, input);
  const { getuid, getgid } = process;
  assert.ok(getuid && getgid, "Expected POSIX user and group IDs");
  /** @param {...string} argv */
  const run = (...argv) =>
    docker(
      "run",
      "--rm",
      "--read-only",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--user=" + getuid() + ":" + getgid(),
      "--tmpfs=/tmp:rw,noexec,nosuid,size=1g",
      ...argv,
    );
  const options = [
    "--cache-dir=/cache",
    "--disable-telemetry",
    "--skip-version-check",
    "--no-progress",
  ];
  // Only the database download has network access. Give it an empty cache directory.
  const cache = mkdtempSync(join(work, "cache-"));
  const db = "--volume=" + cache + ":/cache";
  run(db, scanner, "image", ...options, "--download-db-only");
  // Trivy expects an extracted OCI layout or a Docker save tar. Extract only
  // inside the isolated container to avoid writing archive paths on the runner.
  const reportJson = JSON.parse(
    run(
      "--network=none",
      db,
      "--volume=" + archive + ":/image.tar:ro",
      ...(rollback
        ? [scanner, "image", "--input", "/image.tar"]
        : [
            "--entrypoint=/bin/sh",
            scanner,
            "-ec",
            'mkdir /tmp/oci && tar -xf /image.tar -C /tmp/oci && exec trivy image --input /tmp/oci "$@"',
            "sh",
          ]),
      ...options,
      "--offline-scan",
      "--skip-db-update",
      "--skip-java-db-update",
      "--platform=linux/amd64",
      "--scanners=vuln",
      "--list-all-pkgs",
      "--format=json",
    ),
  );
  const report = object(reportJson);
  const metadata = object(report.Metadata);
  const config = object(metadata.ImageConfig);
  assert.equal(config.os, "linux");
  assert.equal(config.architecture, "amd64");
  assert.ok(
    typeof metadata.ImageID === "string" &&
      /^sha256:[a-f0-9]{64}$/.test(metadata.ImageID),
    "Missing image digest",
  );
  const findings = imageFindings(report);
  if (process.env.EXPECTED_CONFIG_DIGEST)
    assert.equal(metadata.ImageID, process.env.EXPECTED_CONFIG_DIGEST);

  const reportFile = join(work, "report.json");
  writeFileSync(reportFile, JSON.stringify(report));
  const sbomJson = JSON.parse(
    run(
      "--network=none",
      "--volume=" + reportFile + ":/report.json:ro",
      scanner,
      "convert",
      "--cache-dir=/tmp",
      "--format=spdx-json",
      "/report.json",
    ),
  );
  const sbom = object(sbomJson);
  const packages = objects(sbom.packages);
  assert.equal(sbom.spdxVersion, "SPDX-2.3");
  // Fail closed on missing distroless or pnpm package metadata.
  for (const name of [
    "libc6",
    "libatomic1",
    "react-router",
    "better-auth",
    "pg",
  ])
    assert.ok(
      packages.some((pkg) => pkg.name === name),
      "Missing SBOM package " + name,
    );
  // Only new builds use this checkout's Dockerfile. Never label an older
  // rollback with the current runtime or execute it in a deploy job.
  if (!rollback)
    addRuntime(sbom, readFileSync("Dockerfile", "utf8"), process.version);
  writeFileSync(output, JSON.stringify(sbom) + "\n");
  console.log(
    "SPDX packages:",
    objects(sbom.packages).length,
    "Image config:",
    metadata.ImageID,
  );

  console.table(
    findings.map((issue) => ({ ...issue, fix: issue.fix || "unavailable" })),
  );
  const blocking = findings.filter(
    (v) => v.severity === "CRITICAL" || (v.severity === "HIGH" && v.fix),
  );
  assert.equal(
    blocking.length,
    0,
    "CRITICAL or fixable HIGH vulnerabilities in the runtime image",
  );
  if (!rollback) checkBuild(findings, Date.now());
} finally {
  rmSync(work, { recursive: true, force: true });
}
