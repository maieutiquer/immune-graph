// Exercise Cloud Run's architecture, injected port and HTTPS proxy on a random local port.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const host = process.env.PUBLIC_HOST || "atlas.example.org";
const image = process.env.IMAGE || "immune-graph:local-amd64";
const platform = "linux/amd64";
const name = "immune-graph-test-" + randomUUID();
const run = (...args) => execFileSync("docker", args, { stdio: "inherit" });

if (process.env.SKIP_BUILD !== "true")
  run(
    "build",
    "--platform",
    platform,
    "--build-arg",
    "PUBLIC_HOST=" + host,
    "-t",
    image,
    ".",
  );
run(
  "run",
  "--pull=never",
  "-d",
  "--rm",
  "--name",
  name,
  "--platform",
  platform,
  "--read-only",
  "--cap-drop=ALL",
  "--security-opt=no-new-privileges",
  "-e",
  "PORT=8765",
  "-p",
  "127.0.0.1::8765",
  image,
);
try {
  const address = execFileSync("docker", ["port", name, "8765/tcp"], {
    encoding: "utf8",
  }).trim();
  execFileSync(
    process.execPath,
    ["scripts/smoke.mjs", "http://" + address, host],
    { stdio: "inherit" },
  );
  if (process.argv.includes("--browser")) {
    const port = new URL("http://" + address).port;
    execFileSync("pnpm", ["--filter", "web", "run", "test:e2e"], {
      stdio: "inherit",
      env: { ...process.env, CONTAINER_PORT: port },
    });
  }
} finally {
  run("stop", name);
}
