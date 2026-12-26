import assert from "node:assert/strict";
import test from "node:test";

import { entries, studies } from "@repo/knowledge-base";

import { relatedTopics, requiredItem } from "../app/catalog.ts";
import {
  journeyStep,
  linkState,
  readState,
  steps,
  type View,
} from "../app/journey.ts";
import { marginLines, quizLines } from "../app/margins.ts";

await test("each topic and quiz has exactly one non-empty Atlas line", () => {
  function checkLines(lines: [string, string][], ids: string[]) {
    const missing = new Set(ids);
    for (const [id, line] of lines) {
      assert.ok(
        missing.delete(id),
        "Duplicate or unknown commentary key: " + id,
      );
      assert.ok(line.trim(), id);
    }
    assert.deepEqual([...missing], [], "Missing Atlas lines");
  }
  checkLines(marginLines, Object.keys(entries));
  checkLines(quizLines, ["linked", ...studies.map((study) => study.id)]);
  for (const step of steps.slice(0, -1)) assert.ok(step.speaker);
});

await test("all steps reference real concepts and include evidence", () => {
  for (const step of steps) {
    for (const id of [...step.items, ...step.concepts]) {
      assert.ok(entries[id]?.claims.length, id);
    }
  }
});

await test("links preserve the step during detours, even when the default view is implicit", () => {
  for (let step = 1; step <= steps.length; step++) {
    for (const view of ["network", "anatomy", "mechanism"] as View[]) {
      for (const scene of [2, 3, 4]) {
        for (const topic of ["", ...Object.keys(entries)]) {
          const state = { step, view, topic, scene, evidence: !!topic };
          assert.deepEqual(readState(linkState(state), entries), state);
        }
      }
    }
  }
});

await test("legacy artwork links preserve the detour and share a canonical URL", () => {
  const query = "step=3&view=anatomy&scene=2&topic=bcr&evidence=1";
  const state = readState(new URLSearchParams(query + "&art=vector"), entries);
  assert.deepEqual(state, {
    step: 3,
    view: "anatomy",
    scene: 2,
    topic: "bcr",
    evidence: true,
  });
  assert.equal(linkState(state).toString(), query);
});

await test("malformed public links recover safely", () => {
  const parsed = readState(
    new URLSearchParams(
      "step=5.1&topic=__proto__&view=no&art=unknown&scene=500",
    ),
    entries,
  );
  assert.deepEqual(parsed, readState(new URLSearchParams(), entries));
});

await test("missing internal references fail instead of hiding evidence", () => {
  assert.throws(
    () => requiredItem(entries, "unknown"),
    /Missing atlas reference/,
  );
  assert.throws(
    () => requiredItem(entries, "constructor"),
    /Missing atlas reference/,
  );
  assert.throws(() => journeyStep(steps.length + 1), /Unknown journey step/);
});

await test("study steps, quizzes and illustrated detours survive sharing", () => {
  for (const study of studies) {
    for (let step = 1; step <= study.topics.length + 1; step++) {
      const state = {
        journey: study.id,
        step,
        view: "mechanism" as const,
        topic: "mhc",
        scene: 3,
        evidence: true,
      };
      assert.deepEqual(readState(linkState(state), entries, studies), state);
      const simple = new URLSearchParams({
        journey: study.id,
        step: String(step),
      });
      const parsed = readState(simple, entries, studies);
      assert.equal(parsed.view, "network");
      if (step === 1) simple.delete("step");
      assert.equal(linkState(parsed).toString(), simple.toString());
    }
  }
  const parse = (query: string) =>
    readState(new URLSearchParams(query), entries, studies);
  assert.deepEqual(parse("journey=__proto__&step=7"), parse(""));
  assert.deepEqual(parse("journey=defences&step=6"), parse("journey=defences"));
});

await test("suggested reading links across journeys only reference known topics", () => {
  for (const id of Object.keys(entries)) {
    for (const peer of relatedTopics(id, [])) {
      assert.ok(
        id !== peer && entries[peer]?.claims.length,
        id + " to " + peer,
      );
    }
  }
});

await test("the network index and a selected site survive sharing without unrelated data", () => {
  const canonical = (q: string) =>
    linkState(readState(new URLSearchParams(q), entries, studies)).toString();
  for (const q of [
    "map=all",
    "step=3&view=network&map=all",
    "journey=organs&step=2&view=anatomy&site=node",
    "view=anatomy&topic=bcell&map=focus&site=spleen&evidence=1",
    "topic=tcell&map=focus",
    "journey=organs&topic=macrophage&site=tissue",
  ])
    assert.equal(canonical(q + "&answer=2"), q);
  for (const q of [
    "site=skin",
    "map=focus",
    "map=__proto__",
    "site=constructor",
  ])
    assert.equal(canonical(q), "");
  assert.equal(canonical("view=mechanism&map=all"), "view=mechanism");
  assert.equal(canonical("topic=bcell&site=airway"), "topic=bcell");
  assert.equal(
    canonical("topic=bcell&site=node&map=all"),
    "topic=bcell&map=all",
  );
});
