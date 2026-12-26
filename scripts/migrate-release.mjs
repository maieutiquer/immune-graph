// The deployer can update one job. Only the job reads the direct database login.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const env = process.env;
const project = env.TF_VAR_project_id;
const region = env.TF_VAR_region;
const target = env.TF_VAR_environment;
const image = env.TF_VAR_image;
const location = `projects/${project}/locations/${region}`;
const job = location + "/jobs/immune-routes-migrate";

function current() {
  const sha = execFileSync(
    "gh",
    [
      "api",
      `repos/${env.GITHUB_REPOSITORY}/git/ref/heads/main`,
      "--jq",
      ".object.sha",
    ],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    },
  ).trim();
  assert.ok(sha && sha === env.GITHUB_SHA);
}

/** @param {string} path @param {string} [method] @param {object} [data] */
async function request(path, method = "GET", data = {}) {
  const response = await fetch("https://run.googleapis.com/v2/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + env.GOOGLE_OAUTH_ACCESS_TOKEN,
      "Content-Type": "application/json",
    },
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    ...(method === "GET" ? {} : { body: JSON.stringify(data) }),
  });
  if (!response.ok) throw new Error("Cloud Run HTTP " + response.status);
  return response.json();
}

/** @param {string} path @param {string} method @param {object} data */
async function waitFor(path, method, data) {
  current();
  let operation = await request(path, method, data);
  const name = operation.name;
  assert.ok(
    typeof name === "string" &&
      name.startsWith(location + "/operations/") &&
      /^[a-zA-Z0-9_-]+$/.test(name.slice((location + "/operations/").length)),
  );
  const deadline = Date.now() + 300000;
  while (!operation.done) {
    assert.ok(Date.now() < deadline);
    await sleep(2500);
    operation = await request(name);
    assert.equal(operation.name, name);
  }
  assert.ok(!operation.error && operation.response);
  return operation.response;
}

/** @param {Awaited<ReturnType<typeof request>>} config */
function check(config) {
  assert.ok(
    config.name === job &&
      config.etag &&
      !config.reconciling &&
      config.terminalCondition?.state === "CONDITION_SUCCEEDED",
  );
  const task = config.template.template;
  const [container] = task.containers;
  const [volume] = task.volumes;
  assert.ok(
    config.template.taskCount === 1 &&
      task.maxRetries === 0 &&
      task.serviceAccount ===
        `immune-routes-migrate@${project}.iam.gserviceaccount.com` &&
      task.containers.length === 1 &&
      !container.env?.length &&
      !container.workingDir &&
      task.volumes.length === 1 &&
      volume.name === "migration" &&
      volume.secret.secret === "immune-routes-migration-url" &&
      volume.secret.items.length === 1 &&
      volume.secret.items[0].path === "url" &&
      /^[1-9][0-9]*$/.test(env.MIGRATION_SECRET_VERSION ?? "") &&
      volume.secret.items[0].version === env.MIGRATION_SECRET_VERSION,
  );
  assert.deepEqual(container.volumeMounts, [
    { name: "migration", mountPath: "/migration" },
  ]);
  assert.deepEqual(container.command, ["/usr/bin/node"]);
  assert.deepEqual(container.args, ["./scripts/migrate.ts", "release", target]);
  return container;
}

let phase = "configuration";
try {
  assert.ok(
    env.BOOTSTRAP === "false" &&
      env.ROLLBACK === "false" &&
      env.GOOGLE_OAUTH_ACCESS_TOKEN &&
      (target === "production" || target === "staging") &&
      new RegExp("^immune-routes-" + target + "-[a-z0-9]+$").test(
        project ?? "",
      ) &&
      /^[a-z]+-[a-z]+[0-9]+$/.test(region ?? "") &&
      /^sha256:[a-f0-9]{64}$/.test(env.EXPECTED_DIGEST ?? "") &&
      image ===
        `${region}-docker.pkg.dev/${project}/immune-routes/immune-routes@${env.EXPECTED_DIGEST}`,
  );
  let config = await request(job);
  const container = check(config);
  if (container.image !== image) {
    phase = "image update";
    container.image = image;
    await waitFor(job, "PATCH", config);
    config = await request(job);
    assert.equal(check(config).image, image);
  }
  phase = "execution";
  const result = await waitFor(job + ":run", "POST", { etag: config.etag });
  assert.ok(
    result.name.startsWith(job + "/executions/") &&
      result.succeededCount === 1 &&
      result.taskCount === 1 &&
      result.template.containers[0].image === image &&
      result.conditions.some(
        /** @param {{type:string,state:string}} c */ (c) =>
          c.type === "Completed" && c.state === "CONDITION_SUCCEEDED",
      ),
  );
  console.log("Drizzle migration and runtime checks passed for " + target);
} catch (error) {
  // Never send the job definition, provider diagnostics or credentials to Actions.
  const status =
    error instanceof Error && /^Cloud Run HTTP [0-9]{3}$/.test(error.message)
      ? " (" + error.message + ")"
      : "";
  console.error(
    `::error::Migration job ${phase} failed${status}. Check Cloud Run before retrying. Traffic unchanged.`,
  );
  process.exitCode = 1;
}
