// Use only a trusted PR base or previously deployed source revision.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { localDatabase } from "./local-db.mjs";
import { freePort } from "./worktree.mjs";

const sha = process.argv[2];
assert.match(sha ?? "", /^[0-9a-f]{40}$/, "Supply a full base commit SHA");
const base = mkdtempSync(join(tmpdir(), "ir-base-"));
const current = process.cwd();
const migrations = "apps/web/drizzle";
const fixture = "apps/web/tests/upgrade.integration.ts";

function checkHistory() {
  const prior = readdirSync(join(base, migrations)).sort();
  const next = readdirSync(migrations).sort();
  assert.ok(prior.length, "Expected base migration history");
  assert.deepEqual(
    next.slice(0, prior.length),
    prior,
    "Only append migrations after the base history",
  );
  for (const dir of prior) {
    for (const file of ["migration.sql", "snapshot.json"]) {
      const path = join(migrations, dir, file);
      assert.ok(
        readFileSync(path).equals(readFileSync(join(base, path))),
        "Restore the original " + path,
      );
    }
  }
}

async function rehearse() {
  const db = localDatabase({ test: true });
  try {
    const { app, migration } = db.up({ port: await freePort() });
    /**
     * @param {string} cwd
     * @param {NodeJS.ProcessEnv} env
     * @param {...string} args
     */
    const run = (cwd, env, ...args) =>
      execFileSync(process.execPath, args, {
        cwd,
        env: { ...process.env, ...env },
        stdio: "inherit",
      });
    const runtime = { ...app, TEST_DATABASE: "1" };
    run(base, migration, "apps/web/scripts/migrate.ts", "local");
    run(base, runtime, fixture, "seed");
    const login = execFileSync(
      process.execPath,
      ["apps/web/scripts/setup-migrator.ts", "local"],
      {
        env: { ...process.env, ...migration },
        encoding: "utf8",
      },
    );
    const upgrade = { APP_ENV: "local", DATABASE_URL: login };
    // Exercise the hosted role on the upgrade and on an idempotent retry.
    for (let attempt = 0; attempt < 2; attempt++)
      run(current, upgrade, "apps/web/scripts/migrate.ts", "release", "local");
    // Run each version's own auth flow against the upgraded database. Use
    // separate keys so one test suite cannot consume the other's rate limits.
    for (const cwd of [current, base]) {
      console.log(
        cwd === current
          ? "Testing the candidate"
          : "Testing rollback to " + sha,
      );
      run(cwd, runtime, fixture, "verify");
      run(
        cwd,
        { ...runtime, BETTER_AUTH_SECRET: randomBytes(32).toString("hex") },
        "--test",
        "apps/web/tests/email.integration.ts",
      );
    }
  } finally {
    db.cleanup();
  }
}

try {
  const archive = join(base, "base.tar");
  execFileSync("git", ["archive", "--format=tar", "--output", archive, sha]);
  execFileSync("tar", ["-xf", archive, "-C", base]);
  checkHistory();
  execFileSync("pnpm", ["install", "--frozen-lockfile"], {
    cwd: base,
    stdio: "inherit",
  });
  // Each release knows its own seed data and imports. Supply a fixture
  // only for older releases that predate this rehearsal.
  if (!existsSync(join(base, fixture)))
    copyFileSync(fixture, join(base, fixture));
  await rehearse();
} finally {
  rmSync(base, { recursive: true, force: true });
}
