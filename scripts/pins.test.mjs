import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

import { aligned } from "./dependabot-policy.mjs";

await test("CI, Docker and developer tool versions agree", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const dockerfile = readFileSync("Dockerfile", "utf8");
  assert.ok(
    aligned(dockerfile, pkg),
    "Run pnpm run sync:pnpm after updating the pnpm image",
  );
  const node = execFileSync("bash", ["scripts/node-version.sh"], {
    encoding: "utf8",
  }).trim();
  assert.equal(pkg.engines.node, "^" + node, "Align Node with the builder");
  const image = readFileSync(".github/compose.yaml", "utf8").match(
    /^ +image: hashicorp\/terraform:(\d+\.\d+\.\d+)@sha256:[a-f0-9]{64}$/m,
  );
  assert.equal(
    image?.[1],
    readFileSync(".terraform-version", "utf8").trim(),
    "Align Terraform with the CI image",
  );
});
