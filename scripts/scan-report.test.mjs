import assert from "node:assert/strict";
import test from "node:test";

import {
  checkBuild,
  imageFindings,
  infrastructureFindings,
} from "./scan-report.mjs";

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
  const os = {
    Class: "os-pkgs",
    Type: "debian",
    Target: "Linux",
    Packages: ["libc6", "libatomic1"].map((Name) => ({ Name, Version: "1" })),
  };
  const app = {
    Class: "lang-pkgs",
    Type: "node-pkg",
    Target: "Node.js",
    Packages: ["better-auth", "react-router", "pg"].map((Name) => ({
      Name,
      Version: "1",
    })),
  };
  assert.deepEqual(imageFindings({ Results: [os, app] }), []);
  for (const Results of [
    [{}],
    [os],
    [app],
    [os, { ...app, Packages: [] }],
    [app, { ...os, Type: "unrelated" }],
    null,
    [],
    [null],
    [os, app, { Vulnerabilities: {} }],
    [os, app, { Vulnerabilities: [{ Severity: "high" }] }],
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
    imageFindings({ Results: [os, app, { Vulnerabilities: [issue] }, {}] }),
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
      Results: [
        os,
        app,
        { Vulnerabilities: [{ ...issue, FixedVersion: false }] },
      ],
    }),
  );
});

await test("new builds require current review of each unfixed high finding", () => {
  const issue = {
    advisory: "CVE-2026-146838",
    package: "libc6",
    version: "2.41-12+deb13u6",
    severity: "HIGH",
    fix: "",
  };
  const now = Date.parse("2026-12-25");
  checkBuild([issue], now);
  assert.throws(() => checkBuild([issue], Date.parse("2027-01-25")));
  for (const change of [
    { advisory: "different" },
    { package: "different" },
    { version: "different" },
    { fix: "available" },
  ])
    assert.throws(() => checkBuild([issue, { ...issue, ...change }], now));
});
