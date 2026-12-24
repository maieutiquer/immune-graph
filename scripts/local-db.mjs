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
      `IG_POSTGRES_PASSWORD=${token()}\nIG_APP_PASSWORD=${token()}\nBETTER_AUTH_SECRET=${token()}\n`,
      { flag: "wx", mode: 0o600 },
    );
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const credentials = parseEnv(readFileSync(file, "utf8"));
  if (
    ![
      credentials.IG_POSTGRES_PASSWORD,
      credentials.IG_APP_PASSWORD,
      credentials.BETTER_AUTH_SECRET,
    ].every((v) => /^[a-f0-9]{64}$/.test(v))
  )
    throw new Error("Check the generated credentials in .env.postgres");
  return credentials;
}

// Tests use a unique Compose project and volume. Never tear down the developer's data.
export function localDatabase(test = false) {
  const project = test ? "ig-test-" + randomUUID() : "immune-graph";
  const secrets = test
    ? {
        IG_POSTGRES_PASSWORD: token(),
        IG_APP_PASSWORD: token(),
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
          IG_POSTGRES_PASSWORD: secrets.IG_POSTGRES_PASSWORD,
          IG_POSTGRES_PORT: test ? "0" : process.env.IG_POSTGRES_PORT || "5433",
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
          DATABASE_URL: `postgresql://immune_graph_local:${secrets.IG_POSTGRES_PASSWORD}@${address}/immune_graph`,
          IG_APP_PASSWORD: secrets.IG_APP_PASSWORD,
        },
        app: {
          APP_ENV: "local",
          DATABASE_URL: `postgresql://immune_graph_app:${secrets.IG_APP_PASSWORD}@${address}/immune_graph`,
          BETTER_AUTH_SECRET: secrets.BETTER_AUTH_SECRET,
          BETTER_AUTH_URL: test
            ? "http://127.0.0.1:4173"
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
