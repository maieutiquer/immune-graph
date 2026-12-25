import assert from "node:assert/strict";
import test from "node:test";

import { imageFindings, infrastructureFindings } from "./scan-report.mjs";

await test("infrastructure scans require every root and consistent finding counts", () => {
  const clean = [
    "Dockerfile",
    "infrastructure/terraform/bootstrap",
    "infrastructure/terraform/github",
    "infrastructure/terraform/neon",
    "infrastructure/terraform/porkbun",
    "infrastructure/terraform/service",
  ].map((Target) => ({
    Target,
    MisconfSummary: { Successes: 1, Failures: 0 },
  }));
  assert.deepEqual(infrastructureFindings({ Results: clean }), []);
  for (const omitted of clean) {
    const partial = clean.filter((r) => r !== omitted);
    assert.throws(
      () => infrastructureFindings({ Results: partial }),
      /Missing infrastructure checks/,
    );
    assert.throws(
      () =>
        infrastructureFindings({
          Results: [
            ...partial,
            {
              Target: omitted.Target,
              MisconfSummary: { Successes: "1", Failures: 0 },
            },
          ],
        }),
      /Missing infrastructure checks/,
    );
  }
  const file = {
    Target: "infrastructure/terraform/bootstrap/storage.tf",
    MisconfSummary: { Successes: 0, Failures: 1 },
  };
  assert.throws(
    () => infrastructureFindings({ Results: [...clean, file] }),
    /failure count/,
  );
  const issue = { ID: "check", Title: "Review", Severity: "HIGH" };
  const results = [
    ...clean,
    { Target: "suppressed.tf" },
    { ...file, Misconfigurations: [issue] },
  ];
  assert.deepEqual(infrastructureFindings({ Results: results }), [
    { source: file.Target, check: "check", severity: "HIGH", title: "Review" },
  ]);
});

await test("image scans reject malformed reports and retain severity and fix information", () => {
  for (const Results of [
    null,
    [],
    [null],
    [{ Vulnerabilities: {} }],
    [{ Vulnerabilities: [{ Severity: "high" }] }],
  ])
    assert.throws(() => imageFindings({ Results }));
  const issue = {
    Severity: "HIGH",
    VulnerabilityID: "advisory",
    PkgName: "pkg",
    InstalledVersion: "1.0",
    FixedVersion: "2.0",
  };
  assert.deepEqual(
    imageFindings({ Results: [{ Vulnerabilities: [issue] }, {}] }),
    [
      {
        severity: "HIGH",
        advisory: "advisory",
        package: "pkg",
        version: "1.0",
        fix: "2.0",
      },
    ],
  );
  assert.throws(() =>
    imageFindings({
      Results: [{ Vulnerabilities: [{ ...issue, FixedVersion: false }] }],
    }),
  );
});
