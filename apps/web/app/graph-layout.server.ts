import { entries, type Entry } from "@repo/knowledge-base";
import { edges } from "@repo/knowledge-base/network";

import { requiredItem } from "./catalog.ts";

// Deterministic spring layout, in illustration coordinates. Run once on the
// server so hydration, bookmarks and reduced-motion views get the same map.
function positionTopics(catalog: Record<string, Entry>) {
  const ids = Object.keys(catalog);
  const nodes = ids.map((id, i) => {
    const angle = i * 2.399963;
    const d = Math.sqrt((i + 1) / ids.length);
    return {
      id,
      x: 420 + 375 * d * Math.cos(angle),
      y: 280 + 240 * d * Math.sin(angle),
      r: catalog[id]!.kind === "Cell" ? 20 : 8,
      dx: 0,
      dy: 0,
    };
  });
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const pairs = edges.map(
    ({ from, to }) =>
      [requiredItem(byId, from), requiredItem(byId, to)] as const,
  );
  // Start with long-range repulsion. Finish with only collision resolution.
  for (let tick = 0; tick < 205; tick++) {
    const heat = Math.max(0, 1 - tick / 145);
    for (const n of nodes) {
      n.dx = (420 - n.x) * 0.012 * heat;
      n.dy = (280 - n.y) * 0.048 * heat;
    }
    for (const [a, b] of pairs) {
      const x = b.x - a.x,
        y = b.y - a.y;
      const d = Math.sqrt(x * x + y * y) || 1;
      const pull = (0.07 * heat * (d - 56)) / d;
      a.dx += pull * x;
      a.dy += pull * y;
      b.dx -= pull * x;
      b.dy -= pull * y;
    }
    for (const [i, a] of nodes.entries()) {
      for (let j = 0; j < i; j++) {
        const b = nodes[j]!;
        const x = b.x - a.x,
          y = b.y - a.y;
        const d = Math.sqrt(x * x + y * y) || 1;
        const overlap = a.r + b.r + 13 - d;
        const push = (Math.max(0, overlap) * 0.38 + (heat * 41) / (d + 2)) / d;
        a.dx -= push * x;
        a.dy -= push * y;
        b.dx += push * x;
        b.dy += push * y;
      }
    }
    for (const n of nodes) {
      const step = Math.min(1, 12 / (Math.hypot(n.dx, n.dy) || 1));
      n.x = Math.max(22 + n.r, Math.min(818 - n.r, n.x + n.dx * step));
      n.y = Math.max(19 + n.r, Math.min(541 - n.r, n.y + n.dy * step));
    }
  }
  return Object.fromEntries(
    nodes.map((n) => [
      n.id,
      { x: Math.round(n.x), y: Math.round(n.y), r: n.r },
    ]),
  );
}
export type Layout = ReturnType<typeof positionTopics>;

export const layout = positionTopics(entries);
