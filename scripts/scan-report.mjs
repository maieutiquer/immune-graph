import assert from "node:assert/strict";

import { object, objects, text } from "./json.mjs";

/** @param {unknown} report */
export function infrastructureFindings(report) {
  const results = objects(object(report).Results);
  /** @type {Set<string>} */
  const scanned = new Set();
  const findings = results.flatMap((result) => {
    const source = text(result.Target);
    // Trivy also emits file entries containing only suppressed checks.
    if (
      result.MisconfSummary === undefined &&
      result.Misconfigurations === undefined
    )
      return [];
    const summary = object(result.MisconfSummary);
    const issues = objects(
      result.Misconfigurations === undefined ? [] : result.Misconfigurations,
    );
    if (
      typeof summary.Successes === "number" &&
      Number.isSafeInteger(summary.Successes) &&
      summary.Successes > 0
    )
      scanned.add(source);
    assert.ok(
      summary.Failures === issues.length,
      "Inconsistent scanner failure count",
    );
    return issues.map((issue) => ({
      source,
      check: text(issue.ID),
      severity: text(issue.Severity),
      title: text(issue.Title),
    }));
  });
  const targets = [
    "Dockerfile",
    ...["bootstrap", "service", "neon", "github", "porkbun"].map(
      (root) => "infrastructure/terraform/" + root,
    ),
  ];
  for (const target of targets)
    assert.ok(
      scanned.has(target),
      "Missing infrastructure checks for " + target,
    );
  return findings;
}

/** @param {unknown} report */
export function imageFindings(report) {
  const results = objects(object(report).Results);
  // Trivy omits Vulnerabilities for clean targets. Require package
  // evidence from each analyzer independently of the converted SBOM.
  for (const [kind, type, names] of /** @type {const} */ ([
    ["os-pkgs", "debian", ["libc6", "libatomic1"]],
    ["lang-pkgs", "node-pkg", ["better-auth", "react-router", "pg"]],
  ])) {
    const packages = results
      .filter((r) => r.Class === kind && r.Type === type && text(r.Target))
      .flatMap((r) => objects(r.Packages));
    for (const name of names)
      assert.ok(
        packages.some((pkg) => pkg.Name === name && text(pkg.Version)),
        "Missing image scan coverage for " + name,
      );
  }
  return results.flatMap((result) =>
    objects(
      result.Vulnerabilities === undefined ? [] : result.Vulnerabilities,
    ).map((issue) => {
      const severity = text(issue.Severity);
      assert.ok(
        ["UNKNOWN", "LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(severity),
        "Unexpected vulnerability severity",
      );
      return {
        severity,
        advisory: text(issue.VulnerabilityID),
        package: text(issue.PkgName),
        version: text(issue.InstalledVersion),
        fix:
          issue.FixedVersion === undefined || issue.FixedVersion === ""
            ? ""
            : text(issue.FixedVersion),
      };
    }),
  );
}

/** @param {ReturnType<typeof imageFindings>} findings @param {number} now */
export function checkBuild(findings, now) {
  for (const issue of findings) {
    if (issue.severity !== "HIGH") continue;
    // Debian tracks this locale-specific issue as minor for trixie.
    // Revisit even if the vendor still has no supported fix.
    assert.ok(
      issue.advisory === "CVE-2026-146838" &&
        issue.package === "libc6" &&
        issue.version === "2.41-12+deb13u6" &&
        !issue.fix &&
        now < Date.parse("2027-01-25T00:00:00Z"),
      "Unreviewed or expired HIGH finding: " + issue.advisory,
    );
  }
}
