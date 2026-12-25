// Test the production image against an isolated Postgres instance and HTTPS proxy.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";

import { localDatabase } from "./local-db.mjs";

const image = process.env.IMAGE || "immune-routes:local-amd64";
const platform = "linux/amd64";
const run = (...args) => execFileSync("docker", args, { stdio: "inherit" });

if (process.env.SKIP_BUILD !== "true")
  run("build", "--platform", platform, "-t", image, ".");

// Better Auth needs the exact browser origin before the container starts.
const socket = createServer();
await new Promise((resolve, reject) =>
  socket.once("error", reject).listen(0, "127.0.0.1", resolve),
);
const { port } = socket.address();
await new Promise((resolve) => socket.close(resolve));
const origin = "http://127.0.0.1:" + port;
const db = localDatabase(true);
try {
  const { app, migration } = db.up(true);
  const args = [
    "run",
    "--rm",
    "--platform",
    platform,
    "--network",
    db.network,
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges",
  ];
  const start = (config, ...other) =>
    execFileSync(
      "docker",
      [...args, ...Object.keys(config).flatMap((key) => ["-e", key]), ...other],
      {
        stdio: "inherit",
        env: { ...process.env, ...config },
      },
    );
  // Supply the operator code only to this one-off migration container.
  start(
    migration,
    ...[
      "scripts/migrate.ts",
      "drizzle",
      "app/schema.server.ts",
      "app/database-ready.server.ts",
    ].flatMap((path) => [
      "-v",
      `${process.cwd()}/apps/web/${path}:/app/${path}:ro`,
    ]),
    image,
    "./scripts/migrate.ts",
    "local",
  );
  // Check both hosted origins with the exact same image. Never pass hosted
  // credentials to tests. Exercise real database and browser flows locally.
  for (const [environment, host] of [
    ["staging", "staging.immuneroutes.org"],
    ["production", "www.immuneroutes.org"],
    ["local", ""],
  ]) {
    // Docker may still be removing the previous --rm container after stop.
    const name = "immune-routes-test-" + randomUUID();
    start(
      host
        ? { APP_ENV: environment, BETTER_AUTH_URL: "https://" + host }
        : { ...app, BETTER_AUTH_URL: "http://localhost:" + port },
      "--pull=never",
      "-d",
      "--name",
      name,
      "-e",
      "PORT=8765",
      "-p",
      "127.0.0.1:" + port + ":8765",
      image,
    );
    try {
      execFileSync(process.execPath, ["scripts/smoke.mjs", origin, host], {
        stdio: "inherit",
      });
      if (!host && process.argv.includes("--browser")) {
        execFileSync("pnpm", ["--filter", "web", "run", "test:e2e"], {
          stdio: "inherit",
          env: {
            ...process.env,
            CONTAINER_PORT: String(port),
            TEST_DATABASE: "1",
          },
        });
      }
    } finally {
      run("stop", name);
    }
  }
} finally {
  db.cleanup();
}
