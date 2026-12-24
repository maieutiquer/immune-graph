import { execFileSync, spawnSync } from "node:child_process";

import { localDatabase } from "./local-db.mjs";

const test = process.argv.includes("--test");
const db = localDatabase(test);
try {
  const { app, migration } = db.up();
  const env = { ...process.env, ...app, TEST_DATABASE: test ? "1" : "0" };
  execFileSync(process.execPath, ["apps/web/scripts/migrate.ts", "local"], {
    env: { ...process.env, ...migration },
    stdio: "inherit",
  });
  if (test) {
    // Only the migration test receives the ephemeral operator login on stdin.
    execFileSync(
      process.execPath,
      ["apps/web/tests/migrations.integration.ts"],
      {
        env,
        input: migration.DATABASE_URL,
        stdio: ["pipe", "inherit", "inherit"],
      },
    );
    execFileSync(
      process.execPath,
      ["--test", "apps/web/tests/email.integration.ts"],
      { env, stdio: "inherit" },
    );
  }
  if (!process.argv.includes("--db-only")) {
    const result = spawnSync("turbo", ["run", test ? "test:e2e" : "dev"], {
      env,
      stdio: "inherit",
    });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? (result.signal === "SIGINT" ? 130 : 1);
  }
} finally {
  db.cleanup();
}
