// Generate a password-free restore fixture from the real migrations and grants.
// Only this installer needs the checkout. No account data enters Compose.
import { execFileSync } from "node:child_process";

import { localDatabase } from "../local-db.mjs";

const db = localDatabase({ test: true });
try {
  // Only the migration connection is used. No web server binds this port.
  const { migration } = db.up({ port: 4173 });
  execFileSync(process.execPath, ["apps/web/scripts/migrate.ts", "local"], {
    env: { ...process.env, ...migration },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const owner = new URL(migration.DATABASE_URL);
  execFileSync(
    "docker",
    [
      "run",
      "--rm",
      "-i",
      "--network",
      db.network,
      process.argv[2],
      "sh",
      "-ec",
      "read -r PGPASSWORD; export PGPASSWORD; exec pg_dump -w -h db -U immune_routes_local -d immune_routes --no-owner --format=custom",
    ],
    { input: owner.password + "\n", stdio: ["pipe", "inherit", "inherit"] },
  );
} finally {
  db.cleanup();
}
