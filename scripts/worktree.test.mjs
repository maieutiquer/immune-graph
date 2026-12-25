import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { localDatabase } from "./local-db.mjs";
import { localPort, worktreeId } from "./worktree.mjs";

/** @param {import("node:test").TestContext} t */
function temporaryDirectory(t) {
  const root = mkdtempSync(join(tmpdir(), "ir-worktrees-"));
  const cwd = process.cwd();
  const env = process.env;
  t.after(() => {
    process.chdir(cwd);
    process.env = env;
    rmSync(root, { recursive: true, force: true });
  });
  // Keep the fixture independent of user config and Git hook variables.
  process.env = { HOME: root, PATH: root + ":" + env.PATH };
  process.chdir(root);
}

await test("database commands stay in their own checkout", async (t) => {
  temporaryDirectory(t);
  execFileSync("git", ["init", "--quiet"]);
  for (const tree of ["one", "two"])
    execFileSync("git", ["worktree", "add", "--quiet", "--orphan", tree]);

  // Exercise Compose argument selection without contacting a Docker daemon.
  writeFileSync(
    "docker",
    '#!/bin/sh\necho "$IR_POSTGRES_PORT $*" >> calls\necho 127.0.0.1:5555\n',
    { mode: 0o700 },
  );

  assert.equal(worktreeId(), "");
  const disposable = localDatabase({ test: true });
  disposable.up({ port: 4173 });
  disposable.cleanup();
  const temporary = disposable.network.replace(/_default$/, "");
  assert.ok(temporary.startsWith("ir-test-"));
  assert.ok(
    readFileSync("calls", "utf8").includes(`-p ${temporary} down --volumes`),
  );
  assert.throws(() => readFileSync(".env.postgres"), { code: "ENOENT" });
  assert.equal(await localPort(undefined, 5173), 5173);
  const primary = localDatabase();
  assert.throws(() => primary.stop({ remove: true }), /only for linked/);
  primary.up({ port: 5173 });
  assert.match(readFileSync("calls", "utf8"), /^5433 .* -p immune-routes up /m);

  process.chdir("one");
  const id = worktreeId();
  assert.ok(id);
  assert.equal(await localPort("5190", 5173), 5190);
  await assert.rejects(localPort("bad", 5173), /port/);
  const first = localDatabase();
  const project = first.network.replace(/_default$/, "");
  assert.ok(project.startsWith("ir-dev-" + id + "-"));
  const { app } = first.up({ port: 5190 });
  assert.equal(app.BETTER_AUTH_URL, "http://localhost:5190");
  assert.equal(new URL(app.DATABASE_URL).port, "5555");
  localDatabase({ create: false }).stop();
  localDatabase({ create: false }).stop({ remove: true });
  const calls = readFileSync("calls", "utf8").trim().split("\n");
  assert.ok(
    calls.every((line) =>
      line.startsWith(`0 compose -f compose.yaml -p ${project} `),
    ),
  );
  assert.match(calls.at(-2) ?? "", / stop db$/);
  assert.match(calls.at(-1) ?? "", / down --volumes /);

  process.chdir("../two");
  assert.notEqual(worktreeId(), id);
  copyFileSync("../.env.postgres", ".env.postgres");
  assert.throws(() => localDatabase(), /Move the old/);
  copyFileSync("../one/.env.postgres", ".env.postgres");
  assert.notEqual(localDatabase().network, first.network);
});

await test("renaming the primary checkout preserves a linked database", (t) => {
  temporaryDirectory(t);
  execFileSync("git", ["init", "--quiet", "original"]);
  execFileSync("git", [
    "-C",
    "original",
    "worktree",
    "add",
    "--quiet",
    "--orphan",
    "../linked",
  ]);
  process.chdir("linked");
  const id = worktreeId();
  const { network } = localDatabase();
  renameSync("../original", "../renamed");
  execFileSync("git", ["-C", "../renamed", "worktree", "repair", "../linked"]);
  assert.equal(worktreeId(), id);
  assert.equal(localDatabase({ create: false }).network, network);
});
