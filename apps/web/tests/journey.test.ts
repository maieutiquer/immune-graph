import assert from "node:assert/strict";
import test from "node:test";

import { entries } from "@repo/knowledge-base";

import { requiredItem } from "../app/catalog.ts";
import {
  journeyStep,
  linkState,
  readState,
  steps,
  type View,
} from "../app/journey.ts";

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
