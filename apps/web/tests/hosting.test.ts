import assert from "node:assert/strict";
import test from "node:test";

import {
  analyticsConfig,
  commentaryAvailable,
} from "../app/features.server.ts";
import { hostedOrigin } from "../app/origin.server.ts";
import { allowCompression } from "../app/response-headers.server.ts";

await test("commentary defaults on and rejects ambiguous configuration", () => {
  assert.equal(commentaryAvailable(undefined), true);
  assert.equal(commentaryAvailable("true"), true);
  assert.equal(commentaryAvailable("false"), false);
  for (const value of ["", "0", "False", "yes"])
    assert.throws(() => commentaryAvailable(value), /COMMENTARY_ENABLED/);
});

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

await test("only a public project token in a known environment enables analytics", () => {
  const token = "phc_" + "a1".repeat(20);
  for (const environment of ["production", "staging", "local"])
    assert.deepEqual(analyticsConfig(token, environment), {
      token,
      environment,
    });
  for (const environment of [undefined, "", "preview"])
    assert.equal(analyticsConfig(token, environment), null);
  for (const invalid of [
    undefined,
    "",
    "phx_" + "a".repeat(40),
    "phc_short",
    token + "\n",
    token + " ",
    token + "?secret",
    token + "a".repeat(128),
  ])
    assert.equal(analyticsConfig(invalid, "production"), null);
});
