import assert from "node:assert/strict";
import test from "node:test";

import { entries, studies } from "@repo/knowledge-base";
import { mechanismFor } from "@repo/knowledge-base/mechanisms";
import { siteFor, sites } from "@repo/knowledge-base/sites";

import { visualFor } from "../app/explore.ts";
import { layout } from "../app/graph-layout.server.ts";
import { linkState, readState } from "../app/journey.ts";

await test("every library concept has a targeted illustration in all three views", () => {
  for (const id of Object.keys(entries)) {
    for (const view of ["network", "anatomy", "mechanism"]) {
      const state = readState(
        new URLSearchParams({ topic: id, view, map: "focus" }),
        entries,
        studies,
      );
      const visual = visualFor(state, id);
      assert.equal(visual.focus, id);
      if (view === "network") assert.equal(visual.kind, "network");
      if (view === "anatomy") assert.deepEqual(visual.place, siteFor(id));
      if (view === "mechanism")
        assert.deepEqual(visual.mechanism, mechanismFor(id));
    }
  }
  for (const site of sites)
    for (const topic of site.topics) {
      const params = new URLSearchParams({
        view: "anatomy",
        topic,
        site: site.id,
      });
      const state = readState(params, entries, studies);
      assert.equal(linkState(state).toString(), params.toString());
      assert.equal(visualFor(state, topic).place?.id, site.id);
    }
});
await test("all topics fit the map without overlapping hit targets", () => {
  const points = Object.values(layout);
  assert.equal(points.length, Object.keys(entries).length);
  for (const [i, p] of points.entries()) {
    assert.ok(p.x > p.r && p.x < 840 - p.r && p.y > p.r && p.y < 560 - p.r);
    for (const q of points.slice(i + 1))
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= p.r + q.r + 10);
  }
});
