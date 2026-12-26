import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { syncPnpm } from "./sync-pnpm.mjs";

await test("sync the image pin without changing the application lock", (t) => {
  const root = mkdtempSync(join(tmpdir(), "sync-pnpm-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const manifest = join(root, "package.json");
  const lock = join(root, "pnpm-lock.yaml");
  const image = join(root, "Dockerfile");
  const before = '{"packageManager":"pnpm@1.0.0"}';
  const original =
    "---\n    packageManagerDependencies:\n      pnpm:\n        specifier: 1.0.0\n        version: 1.0.0\n---\napp\n";
  const updated = original.replaceAll("1.0.0", "1.1.0");
  writeFileSync(manifest, before);
  writeFileSync(lock, original);
  writeFileSync(image, "FROM ghcr.io/pnpm/pnpm:latest AS pnpm");
  assert.throws(() => syncPnpm(root, () => assert.fail()), /exact pnpm image/);
  writeFileSync(
    image,
    "FROM ghcr.io/pnpm/pnpm:1.1.0@sha256:" + "a".repeat(64) + " AS pnpm",
  );
  for (const [result, error] of /** @type {const} */ ([
    [original, /pin did not update/],
    [updated + "drift", /unrelated/],
    [updated, /cooldown/],
  ])) {
    assert.throws(
      () =>
        syncPnpm(root, (args) => {
          if (args.includes("--frozen-lockfile")) throw new Error("cooldown");
          writeFileSync(lock, result);
        }),
      error,
    );
    assert.equal(readFileSync(manifest, "utf8"), before);
    assert.equal(readFileSync(lock, "utf8"), original);
  }
  /** @type {string[]} */
  const calls = [];
  syncPnpm(root, (args) => {
    calls.push(args[1]);
    assert.equal(
      JSON.parse(readFileSync(manifest, "utf8")).packageManager,
      "pnpm@1.1.0",
    );
    writeFileSync(lock, updated);
  });
  assert.deepEqual(calls, ["--lockfile-only", "--frozen-lockfile"]);
  assert.equal(readFileSync(lock, "utf8"), updated);
});
