import assert from "node:assert/strict";
import test from "node:test";

import { claims, entries, studies } from "../src/content.ts";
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

await test("every reading journey has distinct topics and a sourced quiz explanation", () => {
  const ids = new Set<string>();
  const topics = new Set<string>();
  for (const { id, title, question, topics: items, quiz } of studies) {
    assert.match(id, /^[a-z][a-z0-9-]*$/);
    assert.ok(!ids.has(id), id);
    ids.add(id);
    assert.ok(title.trim() && question.trim() && items.length, id);
    for (const item of items) {
      assert.ok(!topics.has(item) && entries[item]?.claims.length, item);
      topics.add(item);
    }
    assert.ok(quiz.prompt.trim() && items.includes(quiz.topic), id);
    assert.equal(quiz.options.length, 3);
    assert.equal(new Set(quiz.options).size, 3);
    assert.ok(
      quiz.options.every((option) => option.trim()),
      id,
    );
    assert.ok(quiz.options[quiz.answer], id);
    assert.equal(quiz.hints.length, quiz.options.length, id);
    assert.equal(new Set(quiz.hints).size, quiz.options.length, id);
    quiz.hints.forEach((hint, index) => {
      if (index === quiz.answer) assert.equal(hint, null, id);
      else assert.ok(hint?.trim(), id);
    });
    assert.ok(quiz.summary.trim(), id);
    assert.ok(
      studies.some((s) => s.id !== id && s.id === quiz.next),
      id,
    );
    const journeyClaims = items.flatMap((key) => entries[key]!.claims);
    for (const ref of quiz.feedbackClaims) {
      assert.ok(journeyClaims.includes(ref), id + " " + ref);
      assert.ok(!entries[quiz.topic]!.claims.includes(ref), id + " " + ref);
    }
  }
  assert.deepEqual(
    Object.keys(entries)
      .filter((id) => !topics.has(id))
      .sort(),
    [
      "antigen",
      "bcell",
      "bcr",
      "capture",
      "comparison",
      "location",
      "mhc",
      "peptide",
      "priming",
      "processing",
      "recognition",
      "tcell",
      "tcr",
    ],
  );
});
