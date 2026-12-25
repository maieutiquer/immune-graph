import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { object, objects, text } from "./json.mjs";

/** @param {string} dockerfile */
export function nodeSource(dockerfile) {
  const match =
    /^FROM (node:(\d+\.\d+\.\d+)-trixie-slim@sha256:[a-f0-9]{64}) AS node-base$/m.exec(
      dockerfile,
    );
  assert.ok(match, "Missing digest-pinned Node source");
  return { image: match[1], version: match[2] };
}

/** @param {unknown} document @param {string} dockerfile @param {string} runtime */
export function addRuntime(document, dockerfile, runtime) {
  const sbom = object(document);
  const { image, version } = nodeSource(dockerfile);
  assert.equal(runtime, "v" + version, "Runtime differs from Dockerfile");
  const packages = objects(sbom.packages);
  const id = "SPDXRef-NodeRuntime";
  assert.ok(
    !packages.some(
      (pkg) =>
        pkg.SPDXID === id || pkg.name === "node" || pkg.name === "nodejs",
    ),
    "Review duplicate Node inventory",
  );
  const relationships = objects(sbom.relationships);
  const root = relationships.find(
    (rel) =>
      rel.spdxElementId === sbom.SPDXID && rel.relationshipType === "DESCRIBES",
  );
  const container = text(root?.relatedSpdxElement);
  assert.ok(
    packages.some((pkg) => pkg.SPDXID === container),
    "Missing image package",
  );
  sbom.packages = [
    ...packages,
    {
      SPDXID: id,
      name: "node",
      versionInfo: version,
      supplier: "Organization: Node.js Project",
      downloadLocation:
        "https://nodejs.org/dist/v" +
        version +
        "/node-v" +
        version +
        "-linux-x64.tar.xz",
      sourceInfo:
        "/usr/bin/node copied from /usr/local/bin/node in docker.io/library/" +
        image,
      filesAnalyzed: false,
      licenseConcluded: "NOASSERTION",
      licenseDeclared: "NOASSERTION",
      copyrightText: "NOASSERTION",
    },
  ];
  sbom.relationships = [
    ...relationships,
    {
      spdxElementId: container,
      relationshipType: "CONTAINS",
      relatedSpdxElement: id,
    },
  ];
}

/** @param {unknown} releases @param {string} pinned */
export function checkUpdates(releases, pinned) {
  const [major, minor, patch] = pinned.split(".").map(Number);
  const versions = objects(releases).map((release) => text(release.version));
  assert.ok(
    versions.includes("v" + pinned),
    "Pinned Node absent from upstream index",
  );
  for (const version of versions) {
    if (!version.startsWith("v" + major + ".")) continue;
    const match = /^v\d+\.(\d+)\.(\d+)$/.exec(version);
    if (!match) continue;
    assert.ok(
      Number(match[1]) < minor ||
        (Number(match[1]) === minor && Number(match[2]) <= patch),
      "Review Node " +
        version +
        " against pinned " +
        pinned +
        ", including security notices",
    );
  }
}

if (import.meta.main) {
  const response = await fetch("https://nodejs.org/dist/index.json", {
    signal: AbortSignal.timeout(20000),
    redirect: "error",
  });
  assert.ok(response.ok, "Unable to check upstream Node releases");
  checkUpdates(
    await response.json(),
    nodeSource(readFileSync("Dockerfile", "utf8")).version,
  );
}
