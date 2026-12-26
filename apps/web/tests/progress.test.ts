import assert from "node:assert/strict";
import test from "node:test";

import { entries, studies } from "@repo/knowledge-base";

import { inCatalog } from "../app/progress.server.ts";
import {
  applyProgress,
  catalogVersion,
  isProgressChange,
  isSavedProgress,
  startProgress,
} from "../app/progress.ts";

await test("detours and revision updates preserve the intentional checkpoint", () => {
  const empty = startProgress();
  const reading = applyProgress(empty, {
    journey: "complement",
    step: 4,
    topic: "c3b",
    revision: 1,
  });
  assert.equal(empty.latest, undefined);
  assert.equal(reading.latest, "complement");
  assert.deepEqual(reading.seen, { c3b: 1 });
  const detour = applyProgress(reading, { topic: "phagocytosis", revision: 2 });
  assert.equal(detour.journeys, reading.journeys);
  assert.equal(
    applyProgress(detour, { topic: "phagocytosis", revision: 1 }),
    detour,
  );
  assert.deepEqual(detour.seen, { c3b: 1, phagocytosis: 2 });
  const completed = applyProgress(detour, {
    journey: "complement",
    step: 7,
    finish: true,
  });
  assert.equal(completed.journeys.complement?.finished, true);
  assert.equal(
    applyProgress(completed, { journey: "complement", step: 1 }).journeys
      .complement?.finished,
    true,
  );
  assert.notEqual(startProgress().generation, completed.generation);
  assert.ok(isSavedProgress(completed));
});

await test("progress cannot contain quiz answers, arbitrary IDs or impossible steps", () => {
  for (const change of [
    {},
    { journey: "linked" },
    { topic: "__proto__" },
    { topic: "constructor" },
    { step: 2 },
    { topic: "bcell", answer: 0 },
    { topic: "bcell", revision: catalogVersion + 1 },
    { journey: "linked", step: 1.5 },
    { journey: "linked", step: 2, finish: "yes" },
  ])
    assert.equal(isProgressChange(change), false);
  for (const change of [
    { journey: "linked", step: 6 },
    { journey: "unknown", step: 1 },
    { topic: "unknown" },
    { journey: "defences", step: 1, topic: "c3b" },
    { journey: "linked", step: 2, finish: true },
  ])
    assert.equal(inCatalog(change), false);
  assert.equal(isSavedProgress(null), false);
  assert.equal(
    isSavedProgress({ ...startProgress(), seen: { constructor: 1 } }),
    false,
  );
  assert.equal(
    isSavedProgress({
      ...startProgress(),
      journeys: { linked: { step: -1, finished: false } },
    }),
    false,
  );
});

await test("the entire current catalog fits the private snapshot", () => {
  let all = startProgress();
  for (const topic of Object.keys(entries)) {
    assert.ok(isProgressChange({ topic }));
    assert.ok(inCatalog({ topic }));
    all = applyProgress(all, { topic });
  }
  for (const study of studies) {
    const change = { journey: study.id, step: 1, topic: study.topics[0] };
    assert.ok(isProgressChange(change));
    assert.ok(inCatalog(change));
    all = applyProgress(all, change);
  }
  all = applyProgress(all, { journey: "linked", step: 5, finish: true });
  assert.ok(isSavedProgress(all));
  assert.ok(Buffer.byteLength(JSON.stringify(all)) < 32768);
});
