import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const token = () => randomBytes(32).toString("hex");

function devSecrets() {
  const file = ".env.postgres";
  try {
    writeFileSync(
      file,
      `IR_POSTGRES_PASSWORD=${token()}\nIR_APP_PASSWORD=${token()}\nBETTER_AUTH_SECRET=${token()}\n`,
      { flag: "wx", mode: 0o600 },
    );
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const credentials = parseEnv(readFileSync(file, "utf8"));
  if (
    ![
      credentials.IR_POSTGRES_PASSWORD,
      credentials.IR_APP_PASSWORD,
      credentials.BETTER_AUTH_SECRET,
    ].every((v) => /^[a-f0-9]{64}$/.test(v))
  )
    throw new Error("Check the generated credentials in .env.postgres");
  return credentials;
}

// Tests use a unique Compose project and volume. Never tear down the developer's data.
export function localDatabase(test = false) {
  const project = test ? "ir-test-" + randomUUID() : "immune-routes";
  const secrets = test
    ? {
        IR_POSTGRES_PASSWORD: token(),
        IR_APP_PASSWORD: token(),
        BETTER_AUTH_SECRET: token(),
      }
    : devSecrets();
  const compose = (...args) =>
    execFileSync(
      "docker",
      ["compose", "-f", "compose.yaml", "-p", project, ...args],
      {
        env: {
          ...process.env,
          IR_POSTGRES_PASSWORD: secrets.IR_POSTGRES_PASSWORD,
          IR_POSTGRES_PORT: test ? "0" : process.env.IR_POSTGRES_PORT || "5433",
        },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
  return {
    network: project + "_default",
    up(container = false) {
      compose("up", "--wait", "--wait-timeout", "90", "db");
      const address = container
        ? "db:5432"
        : compose("port", "db", "5432").trim();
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
          BETTER_AUTH_URL: test
            ? "http://localhost:4173"
            : "http://localhost:5173",
          GOOGLE_OAUTH_JSON: google,
        },
      };
    },
    cleanup() {
      if (test) compose("down", "--volumes", "--timeout", "5");
    },
  };
}
