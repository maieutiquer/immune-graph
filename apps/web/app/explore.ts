import { mechanismFor } from "@repo/knowledge-base/mechanisms";
import { siteFor, sites } from "@repo/knowledge-base/sites";

import type { AtlasState } from "./journey.ts";

// The original three-node network and numbered scenes are part of public URLs.
// A focus map explicitly follows a topic, even when it also occurs in the lesson.
const linked = [
  "bcell",
  "tcell",
  "antigen",
  "capture",
  "processing",
  "recognition",
];
const details = [
  "bcr",
  "mhc",
  "peptide",
  "tcr",
  "priming",
  "location",
  "comparison",
];

export function isLinked(id: string) {
  return linked.includes(id) || details.includes(id);
}

export function visualFor(state: AtlasState, focus: string) {
  const { view, map, scene, site } = state;
  // Never spotlight a possible answer on an unanswered study quiz.
  if ((map === "all" && view === "network") || (state.journey && !focus))
    return { kind: "all" } as const;
  const original = !focus || (map !== "focus" && !site && isLinked(focus));
  if (view === "network") {
    return !focus || (original && linked.includes(focus))
      ? ({ kind: "linked" } as const)
      : ({ kind: "network", focus } as const);
  }
  if (view === "anatomy") {
    if (original) return { kind: "detail", scene, view } as const;
    const place =
      sites.find((item) => item.id === site && item.topics.includes(focus)) ??
      siteFor(focus);
    return { kind: "site", place, focus } as const;
  }
  // Legacy links can pair a topic with an unrelated numbered scene.
  // Keep the URL intact and use its dedicated illustration in that case.
  const actors =
    scene === 2
      ? ["bcell", "antigen", "bcr", "capture"]
      : scene === 3
        ? ["bcell", "mhc", "peptide", "processing"]
        : ["bcell", "tcell", "mhc", "peptide", "tcr", "recognition"];
  if (original && (!focus || actors.includes(focus)))
    return { kind: "detail", scene, view } as const;
  return { kind: "mechanism", mechanism: mechanismFor(focus), focus } as const;
}

export type Visual = ReturnType<typeof visualFor>;

export function diagramClaims(visual: Visual) {
  switch (visual.kind) {
    case "site":
      return visual.place.claims;
    case "mechanism":
      return visual.mechanism.claims;
    case "linked":
      return ["C-001", "C-002", "C-003", "C-004", "C-005", "C-006"];
    case "detail":
      if (visual.view === "anatomy") return ["C-007", "C-008", "C-020"];
      if (visual.scene === 2) return ["C-002", "C-003"];
      if (visual.scene === 3) return ["C-003", "C-004"];
      return ["C-001", "C-004", "C-005", "C-006"];
    case "all":
    case "network":
      return [];
  }
}
