import assert from "node:assert/strict";
import test from "node:test";

import { mutation, pins, reproduced, upgrade } from "./dependabot-pnpm.mjs";

const from = "12.30.1";
const to = "12.31.0";
const branch = "dependabot/docker/pnpm/pnpm-" + to;
const before =
  "FROM ghcr.io/pnpm/pnpm:" +
  from +
  "@sha256:" +
  "a".repeat(64) +
  " AS pnpm\nFROM node\n";
const after = before.replace(from, to);
await test("only the exact signed image line may change for non-major upgrades", () => {
  assert.deepEqual(upgrade(before, after, branch), { from, to });
  assert.equal(upgrade(before, after, branch + "-other"), undefined);
  assert.equal(upgrade(before, after + "\n", branch), undefined);
  assert.equal(
    upgrade(before, after.replace("@sha256:", ""), branch),
    undefined,
  );
  for (const version of [from, "12.30.0", "12.29.9", "13.0.0"])
    assert.equal(
      upgrade(before, after.replace(to, version), branch.replace(to, version)),
      undefined,
    );
});

const platform = "@pnpm/exe.linux-x64";
const hash = "sha512-" + "A".repeat(86) + "==";
const manifest = '{"packageManager": "pnpm@12.30.1"}\n';
const lock = `---
    packageManagerDependencies:
      pnpm:
        specifier: ${from}
        version: ${from}
  '${platform}@${from}':
    resolution: {integrity: ${hash}}
  pnpm@${from}:
    resolution: {integrity: ${hash}}
---
application: ${from}
`;
const now = 72 * 60 * 60 * 1000;
const integrity = hash.replaceAll("A", "B");
/** @param {string} name */
function registry(name) {
  return {
    time: { [to]: new Date(0).toISOString() },
    versions: {
      [to]: {
        name,
        version: to,
        dist: { integrity },
        optionalDependencies: { [platform]: to },
      },
    },
  };
}
await test("watcher updates exactly two files and guards the branch head", () => {
  const files = pins({ from, to }, manifest, lock, registry, now);
  assert.equal(files["package.json"], manifest.replace(from, to));
  assert.equal(
    files["pnpm-lock.yaml"],
    lock.split("\n---\n")[0].replaceAll(from, to).replaceAll(hash, integrity) +
      "\n---\napplication: " +
      from +
      "\n",
  );
  const head = "a".repeat(40);
  const { input } = mutation(branch, head, to, files).variables;
  assert.equal(input.expectedHeadOid, head);
  assert.equal(input.branch.branchName, branch);
  assert.deepEqual(
    input.fileChanges.additions.map((a) => a.path),
    ["package.json", "pnpm-lock.yaml"],
  );
  assert.equal(
    Buffer.from(input.fileChanges.additions[1].contents, "base64").toString(),
    files["pnpm-lock.yaml"],
  );
});
await test("untrusted registry data and changed lock layouts fail closed", () => {
  assert.throws(
    () => pins({ from, to }, manifest, lock, registry, now - 1),
    /immature/,
  );
  assert.throws(
    () => pins({ from, to }, manifest, lock, () => registry("other"), now),
    /invalid/,
  );
  assert.throws(
    () =>
      pins(
        { from, to },
        manifest,
        lock.replace(platform, platform + "-other"),
        registry,
        now,
      ),
    /platform/,
  );
  assert.throws(
    () => pins({ from, to }, manifest, "unexpected", registry, now),
    /pins/,
  );
  assert.throws(
    () =>
      pins(
        { from, to },
        manifest,
        lock,
        (name) => {
          const data = registry(name);
          data.versions[to].dist.integrity += "\n  malicious: true";
          return data;
        },
        now,
      ),
    /invalid/,
  );
});

await test("a green Application job must actually reproduce this head", () => {
  const head = "b".repeat(40);
  const step = {
    name: "Reproduce pnpm pins from the base revision",
    conclusion: "success",
  };
  const job = {
    name: "Application",
    head_sha: head,
    conclusion: "success",
    steps: [step],
  };
  assert.ok(reproduced(job, head));
  assert.ok(!reproduced(job, "a".repeat(40)));
  assert.ok(
    !reproduced({ ...job, steps: [{ ...step, conclusion: "skipped" }] }, head),
  );
  assert.ok(!reproduced({ ...job, steps: [] }, head));
});
