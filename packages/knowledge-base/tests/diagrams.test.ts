import assert from "node:assert/strict";
import test from "node:test";

import { claims, entries } from "../src/content.ts";
import {
  mechanismClaims,
  mechanismFor,
  mechanisms,
} from "../src/mechanisms.ts";
import { edges, networkClaims } from "../src/network.ts";
import { siteClaims, siteFor, sites } from "../src/sites.ts";
import { validateContent } from "../src/validate.ts";

await test("the labelled network has no duplicate pairs or unreachable topics", () => {
  const seen = new Set<string>();
  const peers = new Map(
    Object.keys(entries).map((id) => [id, new Set<string>()]),
  );
  for (const { from, to, label } of edges) {
    assert.notEqual(from, to);
    assert.ok(label.trim());
    const key = [from, to].sort().join("/");
    assert.ok(!seen.has(key), key);
    seen.add(key);
    peers.get(from)!.add(to);
    peers.get(to)!.add(from);
  }
  const reached = new Set(["bcell"]);
  for (const id of reached)
    for (const next of peers.get(id)!) reached.add(next);
  assert.deepEqual(reached, new Set(Object.keys(entries)));
});

await test("each concept has an anatomical setting and a unique illustrated mechanism", () => {
  const ids = Object.keys(entries);
  for (const id of ids) {
    assert.ok(siteFor(id).topics.includes(id), id);
    assert.ok(mechanismFor(id).topics.includes(id), id);
  }
  assert.deepEqual(mechanisms.flatMap((m) => m.topics).sort(), ids.sort());
  for (const registry of [sites, mechanisms]) {
    assert.equal(
      new Set(registry.map((item) => item.id)).size,
      registry.length,
    );
    for (const item of registry) {
      assert.ok(item.title.trim() && item.topics.length);
      assert.equal(new Set(item.topics).size, item.topics.length, item.id);
      for (const id of item.topics) assert.ok(Object.hasOwn(entries, id), id);
    }
  }
  for (const s of sites) {
    assert.equal(siteFor(s.topics[0]!).id, s.id);
    for (const [label, x, y, topics] of s.points) {
      assert.ok(
        label.trim() && topics.length && x > 0 && x < 840 && y > 0 && y < 560,
      );
    }
  }
  for (const m of mechanisms) {
    assert.ok(m.caption.trim());
    assert.equal(m.flow.length, m.actors.length - 1, m.id);
    assert.match(m.flow, /^[<>·+]*$/);
  }
});

await test("each connection and scene cites registered evidence and every claim is used", () => {
  const all = {
    ...claims,
    ...networkClaims,
    ...siteClaims,
    ...mechanismClaims,
  };
  assert.equal(
    Object.keys(all).length,
    [claims, networkClaims, siteClaims, mechanismClaims].reduce(
      (n, c) => n + Object.keys(c).length,
      0,
    ),
  );
  assert.deepEqual(
    validateContent(entries, all, [...edges, ...sites, ...mechanisms]),
    [],
  );
});

await test("landmarks separate source, transport and target cells", () => {
  const marker = (id: string) =>
    siteFor(id).points.find((point) => point[3].includes(id))!;
  assert.equal(marker("plasma")[0], "Plasma cell");
  assert.ok(marker("plasma")[2] > marker("pigr")[2]);
  assert.equal(marker("apoptosis")[0], "Tumour cells");
  assert.notEqual(marker("apoptosis"), marker("cd8"));
});
