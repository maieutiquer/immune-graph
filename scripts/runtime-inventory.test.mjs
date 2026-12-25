import assert from "node:assert/strict";
import test from "node:test";

import { addRuntime, checkUpdates } from "./runtime-inventory.mjs";

await test("bind the copied Node to the image and the pinned source", () => {
  const dockerfile =
    "FROM node:26.9.1-trixie-slim@sha256:" + "a".repeat(64) + " AS node-base";
  const sbom = {
    SPDXID: "SPDXRef-DOCUMENT",
    packages: [{ SPDXID: "SPDXRef-image" }],
    relationships: [
      {
        spdxElementId: "SPDXRef-DOCUMENT",
        relationshipType: "DESCRIBES",
        relatedSpdxElement: "SPDXRef-image",
      },
    ],
  };
  assert.throws(() => addRuntime(sbom, dockerfile, "v26.9.0"), /differs/);
  assert.throws(() =>
    addRuntime({ ...sbom, relationships: [] }, dockerfile, "v26.9.1"),
  );
  addRuntime(sbom, dockerfile, "v26.9.1");
  assert.partialDeepStrictEqual(sbom.packages[1], {
    name: "node",
    versionInfo: "26.9.1",
    SPDXID: "SPDXRef-NodeRuntime",
  });
  assert.equal(sbom.relationships[1].relatedSpdxElement, "SPDXRef-NodeRuntime");
  assert.throws(() => addRuntime(sbom, dockerfile, "v26.9.1"), /duplicate/);
});

await test("even a regular point release can contain a security fix", () => {
  const releases = ["v27.1.1", "v26.9.0", "v26.8.12"].map((version) => ({
    version,
  }));
  checkUpdates(releases, "26.9.0");
  assert.throws(() => checkUpdates([], "26.9.0"));
  for (const version of ["v26.9.1", "v26.10.0"])
    assert.throws(
      () => checkUpdates([...releases, { version, security: false }], "26.9.0"),
      /Review Node/,
    );
});
