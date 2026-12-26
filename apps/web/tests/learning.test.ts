import assert from "node:assert/strict";
import { test } from "node:test";

import { entries, studies } from "@repo/knowledge-base";

import {
  checkpoint,
  continueReading,
  discovery,
  revisions,
} from "../app/learning.ts";
import { catalogVersion, type Progress } from "../app/progress.ts";

const initial: Progress = { baseline: 1, seen: {}, journeys: {} };
const revision = { introduced: 2, revised: 3, note: "Revised example" };

await test("new, unseen and revised topics are distinct from progress and completion", () => {
  assert.equal(discovery("c3b", null, revision), undefined);
  assert.equal(discovery("c3b", initial), "Unvisited");
  assert.equal(discovery("c3b", initial, revision), "New");
  assert.equal(
    discovery("c3b", { ...initial, baseline: 3 }, revision),
    "Unvisited",
  );
  assert.equal(
    discovery("c3b", { ...initial, seen: { c3b: 2 } }, revision),
    "Updated",
  );
  assert.equal(
    discovery("c3b", { ...initial, seen: { c3b: 3 } }, revision),
    "Visited",
  );
  for (const [id, change] of Object.entries(revisions)) {
    assert.ok(Object.hasOwn(entries, id));
    assert.ok(change.note.trim());
    assert.ok(
      change.introduced >= 1 &&
        change.introduced <= change.revised &&
        change.revised <= catalogVersion,
    );
  }
});

await test("continue matches stable IDs after a reorder and handles missing routes", () => {
  const data = {
    ...initial,
    latest: "complement",
    journeys: { complement: { step: 2, topic: "c3b", finished: false } },
  };
  assert.equal(continueReading(data, studies)?.step, 4);
  assert.equal(continueReading(data, []), undefined);
  data.journeys.complement.finished = true;
  assert.equal(continueReading(data, studies), undefined);
  assert.equal(
    checkpoint(
      data,
      studies.find((s) => s.id === "complement"),
    )?.finished,
    true,
  );
});
