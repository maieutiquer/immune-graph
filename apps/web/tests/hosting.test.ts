import assert from "node:assert/strict";
import test from "node:test";

import { hostedOrigin } from "../app/origin.server.ts";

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
