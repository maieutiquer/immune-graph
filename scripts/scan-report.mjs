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
  assert.ok(results.length > 0, "Missing image scan results");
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
