import assert from "node:assert/strict";
import test from "node:test";

import { hostedOrigin } from "../app/origin.server.ts";
import { allowCompression } from "../app/response-headers.server.ts";

await test("only deployed environments have a proxy exception", () => {
  assert.equal(hostedOrigin("staging"), "https://staging.immuneroutes.org");
  assert.equal(hostedOrigin("production"), "https://www.immuneroutes.org");
  for (const target of [
    undefined,
    "",
    "local",
    "preview",
    "Production",
    "*.run.app",
    "https://www.immuneroutes.org",
  ])
    assert.equal(hostedOrigin(target), undefined);
});

await test("compression policy excludes private responses independently of body size", () => {
  assert.equal(allowCompression("/", false, "no-store"), true);
  assert.equal(
    allowCompression("/assets/app.js", false, "public, immutable"),
    true,
  );
  assert.equal(allowCompression("/api/account", false, ""), false);
  assert.equal(allowCompression("/", true, "public"), false);
  assert.equal(allowCompression("/", false, "no-store, Private"), false);
});
