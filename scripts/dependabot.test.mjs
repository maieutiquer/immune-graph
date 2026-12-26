import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  aligned,
  candidate,
  dependencyFiles,
  ghcrCooldown,
  green,
  ready,
  repo,
  sha,
  signed,
} from "./dependabot-policy.mjs";
import { npmReleases, verdict } from "./dependabot-review.mjs";

await test("registry evidence uses only npm package names and exact versions", () => {
  assert.deepEqual(
    npmReleases(`- dependency-name: lucide-react
  dependency-version: 1.95.0
- dependency-name: "@types/node"
  dependency-version: '26.6.12'
- dependency-name: ../other
  dependency-version: 1.0.0
- dependency-name: other
  dependency-version: 1.2.3?token=x`),
    [
      { name: "lucide-react", version: "1.95.0" },
      { name: "@types/node", version: "26.6.12" },
    ],
  );
});

const head = "a".repeat(40);
const main = "b".repeat(40);
const user = { id: 49699333 };
const repository = { full_name: repo };
const pr = {
  user,
  commits: 1,
  state: "open",
  draft: false,
  base: { repo: repository, ref: "main" },
  head: { repo: repository, ref: "dependabot/npm_and_yarn/example", sha: head },
  mergeable_state: "clean",
};

await test("only a single same-repository Dependabot update qualifies", () => {
  assert.ok(candidate(pr));
  for (const change of [
    { user: { id: 123, login: "dependabot[bot]" } },
    { draft: true },
    { commits: 2 },
    { state: "closed" },
    { base: { ...pr.base, ref: "dev" } },
    { head: { ...pr.head, repo: { full_name: "fork/example" } } },
    { head: { ...pr.head, ref: "someone/patch" } },
  ])
    assert.equal(candidate({ ...pr, ...change }), false);
  const commit = {
    author: user,
    committer: { login: "web-flow" },
    commit: { verification: { verified: true } },
  };
  assert.ok(signed(commit));
  assert.equal(signed({ ...commit, author: { id: 123 } }), false);
  assert.equal(
    signed({ ...commit, commit: { verification: { verified: false } } }),
    false,
  );
});

await test("a changed head, blocked PR or moving main invalidates the merge", () => {
  assert.ok(ready(pr, head, main, main));
  assert.equal(ready(pr, main, main, main), false);
  assert.equal(ready(pr, head, main, head), false);
  assert.equal(
    ready({ ...pr, mergeable_state: "blocked" }, head, main, main),
    false,
  );
  assert.throws(() => sha("HEAD~1"));
});

await test("missing, pending, neutral, failed and lookalike checks fail closed", () => {
  const ci = ["Application", "Terraform", "Image and desktop Chrome"].map(
    (name) => ({ name, app: { id: 15368 }, conclusion: "success" }),
  );
  const codeql = { name: "CodeQL", app: { id: 57789 }, conclusion: "success" };
  assert.ok(green([...ci, codeql], false));
  assert.equal(green(ci, false), false);
  for (const conclusion of [null, "failure", "neutral", "cancelled", "skipped"])
    assert.equal(green([...ci, { ...codeql, conclusion }], false), false);
  assert.equal(green([...ci.slice(1), codeql], false), false);
  assert.equal(
    green([...ci.slice(1), codeql, { ...ci[0], app: { id: 1 } }], false),
    false,
  );
  const release = [
    ...ci.map((c) => ({ ...c, name: "checks / " + c.name })),
    ...["actions", "javascript-typescript"].map((lang) => ({
      ...ci[0],
      name: "Analyze (" + lang + ")",
    })),
  ];
  assert.ok(
    green(
      [...release, { name: "production / deploy", conclusion: null }],
      true,
    ),
  );
  assert.equal(
    green([...release, { name: "staging", conclusion: "failure" }], true),
    false,
  );
  assert.equal(green(release.slice(1), true), false);
});

await test("dependency files and aligned pnpm versions are required even with passing CI", () => {
  assert.ok(dependencyFiles(["apps/web/package.json", "pnpm-lock.yaml"]));
  assert.ok(dependencyFiles(["Dockerfile"]));
  assert.equal(dependencyFiles(["package.json", "scripts/check.mjs"]), false);
  assert.equal(dependencyFiles([]), false);
  const dockerfile =
    "FROM ghcr.io/pnpm/pnpm:12.31.0@sha256:" + "a".repeat(64) + " AS pnpm\n";
  assert.ok(aligned(dockerfile, { packageManager: "pnpm@12.31.0" }));
  assert.equal(aligned(dockerfile, { packageManager: "pnpm@12.30.1" }), false);
});

await test("the final answer must match the reviewed SHA and cite evidence to merge", () => {
  const answer = {
    head,
    decision: "merge",
    findings: "compatible",
    sources: ["https://example.org/release"],
    opportunities: "none",
  };
  assert.equal(verdict(answer, head).decision, "merge");
  assert.throws(() => verdict(answer, main));
  for (const bad of [
    { decision: "yes" },
    { sources: [] },
    { sources: ["file:///tmp/x"] },
    { findings: "" },
  ])
    assert.throws(() => verdict({ ...answer, ...bad }, head));
  assert.equal(
    verdict({ ...answer, decision: "hold", sources: [] }, head).decision,
    "hold",
  );
});

await test("GHCR waits exactly 72 hours per digest across polls and rebases", (t) => {
  const state = mkdtempSync(join(tmpdir(), "ghcr-"));
  t.after(() => rmSync(state, { recursive: true, force: true }));
  const start = Date.UTC(2026, 11, 25);
  const hour = 3600000;
  const first = "a".repeat(64),
    second = "b".repeat(64);
  const docker = "+FROM ghcr.io/pnpm/pnpm:12.31.0@sha256:" + first + " AS pnpm";
  const compose =
    '+    image: "ghcr.io/zizmorcore/zizmor:1.0@sha256:' + second + '"';
  assert.deepEqual(
    ghcrCooldown(state, "-FROM ghcr.io/old/image\n+FROM node:26", start),
    { until: 0, digests: [] },
  );
  const initial = ghcrCooldown(state, docker, start);
  assert.equal(initial.until, start + 72 * hour);
  assert.deepEqual(
    ghcrCooldown(state, docker.replace("12.31.0", "latest"), initial.until - 1),
    initial,
  );
  assert.equal(ghcrCooldown(state, docker, initial.until).until, initial.until);
  const batch = ghcrCooldown(state, docker + "\n" + compose, initial.until);
  assert.deepEqual(batch, {
    digests: [first, second],
    until: start + 144 * hour,
  });
  assert.equal(
    ghcrCooldown(state, compose, batch.until + hour).until,
    batch.until,
  );
  assert.throws(
    () =>
      ghcrCooldown(
        state,
        docker + "\n+image: ghcr.io/user/image:latest",
        start,
      ),
    /Unpinned/,
  );
  writeFileSync(join(state, "ghcr-" + first + ".seen"), "");
  assert.throws(() => ghcrCooldown(state, docker, batch.until), /Invalid/);
});

await test("only a recorded second commit on the exact PR head qualifies", () => {
  const synced = { ...pr, commits: 2 };
  assert.ok(candidate(synced, head));
  assert.ok(ready(synced, head, main, main, head));
  assert.ok(!candidate(synced, main));
  assert.ok(!candidate(synced));
  assert.ok(!candidate({ ...synced, commits: 3 }, head));
  assert.ok(!candidate({ ...synced, user: { id: 123 } }, head));
  assert.ok(!ready(synced, head, main, head, head));
});
