import assert from "node:assert/strict";
import test from "node:test";

import { claims, entries } from "../src/content.ts";
import { validateContent } from "../src/validate.ts";

await test("the atlas has evidence for every entry and uses every registered claim", () => {
  assert.ok(Object.keys(entries).length > 0);
  assert.deepEqual(validateContent(entries, claims), []);
});

await test("an entry cannot silently lose all its evidence", () => {
  const fixture = structuredClone(entries);
  fixture.bcr!.claims = [];
  assert.ok(validateContent(fixture, claims).includes("bcr: missing evidence"));
});

await test("a missing reference and its newly orphaned claim are both reported", () => {
  const fixture = structuredClone(entries);
  fixture.location!.claims = ["C-999", "C-007"];
  assert.deepEqual(validateContent(fixture, claims), [
    "location: unknown claim C-999",
    "C-008: unused claim",
  ]);
});

await test("a title cannot double as another entity's alias", () => {
  const fixture = structuredClone(entries);
  fixture.tcr!.aliases.push("B CELL RECEPTOR");
  assert.deepEqual(validateContent(fixture, claims), [
    'tcr: "B CELL RECEPTOR" also names bcr',
  ]);
});

await test("a citation must have a passage, scope limitation and HTTPS URL", () => {
  const fixture = structuredClone(claims);
  fixture["C-001"]!.locator = "  ";
  fixture["C-002"]!.limit = "";
  fixture["C-003"]!.url = "no address";
  fixture["C-004"]!.url = "javascript:void(0)";
  assert.deepEqual(validateContent(entries, fixture), [
    "C-001: missing locator",
    "C-002: missing limit",
    "C-003: invalid source URL",
    "C-004: invalid source URL",
  ]);
});
