// Test the production image against an isolated Postgres instance and HTTPS proxy.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

import { localDatabase } from "./local-db.mjs";
import { testResponses } from "./test-response.mjs";
import { freePort, worktreeId } from "./worktree.mjs";

const image =
  process.env.IMAGE || "immune-routes:" + (worktreeId() || "local") + "-amd64";
const platform = "linux/amd64";
/** @param {...string} args */
const run = (...args) => execFileSync("docker", args, { stdio: "inherit" });

if (process.env.SKIP_BUILD !== "true")
  run("build", "--platform", platform, "-t", image, ".");

const port = await freePort();
const origin = "http://127.0.0.1:" + port;
const db = localDatabase({ test: true });
try {
  const { app, migration } = db.up({ port, container: true });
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
  /**
   * @param {NodeJS.ProcessEnv} config
   * @param {...string} other
   */
  const start = (config, ...other) =>
    execFileSync(
      "docker",
      [...args, ...Object.keys(config).flatMap((key) => ["-e", key]), ...other],
      {
        stdio: "inherit",
        env: { ...process.env, ...config },
      },
    );
  // The two different shutdown signals can arrive while a request drains.
  // Exercise the real image entry point with a counted pool shutdown.
  start(
    { APP_ENV: "local" },
    image,
    "--input-type=module",
    "--eval",
    `import assert from "node:assert/strict";
     import { entry } from "./build/server/index.js";
     let closes = 0;
     entry.module.httpRuntime.closeServices = async () => { closes++; };
     await import("./server.mjs");
     setImmediate(() => {
       process.emit("SIGTERM");
       process.emit("SIGINT");
     });
     process.once("beforeExit", () => assert.equal(closes, 1));`,
  );
  // Both failure paths must write only the fixed incident and exit promptly.
  for (const failure of [
    'setImmediate(() => { throw new Error("private diagnostic") });',
    'Promise.reject(new Error("private diagnostic"));',
  ]) {
    const crash = spawnSync(
      "docker",
      [
        ...args,
        "-e",
        "APP_ENV=local",
        image,
        "--input-type=module",
        "--eval",
        'await import("./server.mjs");' + failure,
      ],
      { encoding: "utf8", timeout: 30000 },
    );
    assert.equal(crash.status, 1);
    assert.deepEqual(JSON.parse(crash.stderr), {
      severity: "ERROR",
      "@type":
        "type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent",
      event: "atlas_error",
      message: "Fatal server error",
      operation: "http",
    });
  }
  // Supply the operator code only to this one-off migration container.
  start(
    migration,
    ...[
      "scripts/migrate.ts",
      "drizzle",
      "app/schema.server.ts",
      "app/table-policy.server.ts",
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
  for (const [environment, host, commentary] of [
    ["staging", "staging.immuneroutes.org"],
    ["production", "www.immuneroutes.org"],
    ["local", "", "false"],
    ["local", "", "true"],
  ]) {
    // Docker may still be removing the previous --rm container after stop.
    const name = "immune-routes-test-" + randomUUID();
    start(
      host
        ? {
            APP_ENV: environment,
            BETTER_AUTH_URL: "https://" + host,
            PUBLIC_OPERATOR_DETAILS: "Example Operator",
            PUBLIC_CONTACT_EMAIL: "support@example.org",
            RELEASE_SHA: "a".repeat(40),
            GOOGLE_CLOUD_PROJECT: "atlas-example",
          }
        : {
            ...app,
            COMMENTARY_ENABLED: commentary,
            POSTHOG_PROJECT_TOKEN:
              commentary === "true" ? "phc_" + "a".repeat(40) : "",
          },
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
      await testResponses(origin, host, name, commentary === "true");
      if (!host && process.argv.includes("--browser")) {
        execFileSync("pnpm", ["--filter", "web", "run", "test:e2e"], {
          stdio: "inherit",
          env: {
            ...process.env,
            COMMENTARY_ENABLED: commentary,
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
