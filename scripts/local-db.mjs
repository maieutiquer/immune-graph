import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { worktreeId } from "./worktree.mjs";

const token = () => randomBytes(32).toString("hex");

/** @param {{linked: boolean, create: boolean}} options */
function devSecrets({ linked, create }) {
  const file = ".env.postgres";
  if (create) {
    const volume = linked ? `IR_VOLUME_ID=${randomUUID()}\n` : "";
    try {
      writeFileSync(
        file,
        `IR_POSTGRES_PASSWORD=${token()}\nIR_APP_PASSWORD=${token()}\nBETTER_AUTH_SECRET=${token()}\n${volume}`,
        { flag: "wx", mode: 0o600 },
      );
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "EEXIST"
      ))
        throw error;
    }
  }
  const credentials = parseEnv(readFileSync(file, "utf8"));
  if (
    ![
      credentials.IR_POSTGRES_PASSWORD,
      credentials.IR_APP_PASSWORD,
      credentials.BETTER_AUTH_SECRET,
    ].every((v) => v && /^[a-f0-9]{64}$/.test(v))
  )
    throw new Error("Check the generated credentials in .env.postgres");
  return credentials;
}

// Tests use a unique Compose project and volume. Never tear down the developer's data.
export function localDatabase({ test = false, create = true } = {}) {
  const id = test ? "" : worktreeId();
  const secrets = test
    ? {
        IR_POSTGRES_PASSWORD: token(),
        IR_APP_PASSWORD: token(),
        BETTER_AUTH_SECRET: token(),
      }
    : devSecrets({ linked: Boolean(id), create });
  // A removed worktree may leave a volume behind. Recreating it at the
  // same path with fresh credentials must never attach to that old volume.
  let project = "immune-routes";
  if (test) project = "ir-test-" + randomUUID();
  else if (id) {
    if (!/^[a-f0-9-]{36}$/.test(secrets.IR_VOLUME_ID ?? ""))
      throw new Error(
        "Move the old .env.postgres aside and run pnpm db:up in this worktree",
      );
    project = `ir-dev-${id}-${secrets.IR_VOLUME_ID}`;
  }
  /** @param {...string} args */
  const compose = (...args) =>
    execFileSync(
      "docker",
      ["compose", "-f", "compose.yaml", "-p", project, ...args],
      {
        env: {
          ...process.env,
          IR_POSTGRES_PASSWORD: secrets.IR_POSTGRES_PASSWORD,
          IR_POSTGRES_PORT: test
            ? "0"
            : process.env.IR_POSTGRES_PORT || (id ? "0" : "5433"),
        },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
  return {
    network: project + "_default",
    stop({ remove = false } = {}) {
      if (remove) {
        if (!id) throw new Error("db:remove is only for linked worktrees");
        compose("down", "--volumes", "--timeout", "5");
      } else compose("stop", "db");
    },
    /** @param {{ port: number, container?: boolean }} options */
    up({ port, container = false }) {
      compose("up", "--wait", "--wait-timeout", "90", "db");
      const address = container
        ? "db:5432"
        : compose("port", "db", "5432").trim();
      if (!test) console.log(`Postgres (${project}) listening at ${address}`);
      const google = test
        ? JSON.stringify({
            web: {
              client_id: "local-test.apps.googleusercontent.com",
              client_secret: token(),
            },
          })
        : process.env.GOOGLE_OAUTH_JSON || "";
      return {
        migration: {
          APP_ENV: "local",
          DATABASE_URL: `postgresql://immune_routes_local:${secrets.IR_POSTGRES_PASSWORD}@${address}/immune_routes`,
          IR_APP_PASSWORD: secrets.IR_APP_PASSWORD,
        },
        app: {
          APP_ENV: "local",
          DATABASE_URL: `postgresql://immune_routes_app:${secrets.IR_APP_PASSWORD}@${address}/immune_routes`,
          BETTER_AUTH_SECRET: secrets.BETTER_AUTH_SECRET,
          BETTER_AUTH_URL: `http://localhost:${port}`,
          GOOGLE_OAUTH_JSON: google,
        },
      };
    },
    cleanup() {
      if (test) compose("down", "--volumes", "--timeout", "5");
    },
  };
}
