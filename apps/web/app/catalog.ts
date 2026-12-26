// Links are validated before lookup. Broken internal references must not
// silently drop a concept or its supporting evidence.
export function requiredItem<T>(items: Record<string, T>, id: string): T {
  const item = items[id];
  if (!Object.hasOwn(items, id) || item === undefined)
    throw new Error("Missing atlas reference");
  return item;
}

// Reading suggestions across journeys. These links do not encode causation.
const connections = [
  ["innate", "pattern-recognition"],
  ["adaptive", "comparison"],
  ["humoral", "antibody"],
  ["cell-mediated", "cd8"],
  ["haematopoiesis", "monocyte"],
  ["marrow", "bcell"],
  ["thymus", "central-tolerance"],
  ["recombination", "bcr"],
  ["recombination", "tcr"],
  ["clonal-selection", "memory-b"],
  ["lymph", "dendritic"],
  ["node", "location"],
  ["recirculation", "priming"],
  ["spleen", "marrow"],
  ["malt", "iga"],
  ["epithelium", "th17"],
  ["microbiota", "malt"],
  ["ilc3", "th17"],
  ["macrophage", "th1"],
  ["cytokines", "th2"],
  ["inflammation", "inflammation-resolution"],
  ["neutrophil", "neutrophil-apoptosis"],
  ["phagocytosis", "c3b"],
  ["classical", "igm"],
  ["mac", "complement-deficiency"],
  ["missing-self", "mhc-i"],
  ["nk", "cd8"],
  ["dendritic", "priming"],
  ["mhc-i", "mhc"],
  ["cross-presentation", "tumour-antigen"],
  ["apoptosis", "efferocytosis"],
  ["tfh", "tcell"],
  ["th2", "eosinophil"],
  ["germinal-centre", "recognition"],
  ["switching", "ige"],
  ["plasma", "antibody"],
  ["igg", "classical"],
  ["ige", "immediate-allergy"],
  ["memory-t", "clonal-selection"],
  ["receptor-editing", "bcr"],
  ["peripheral-tolerance", "costimulation"],
  ["type-iii", "classical"],
  ["type-iv", "cell-mediated"],
  ["scid", "adaptive"],
  ["allograft", "mhc-i"],
  ["pd-l1", "cd8"],
] as const;

export function relatedTopics(id: string, peers: readonly string[]) {
  const links = connections.flatMap(([a, b]) =>
    a === id ? [b] : b === id ? [a] : [],
  );
  return [...new Set([...links, ...peers.filter((peer) => peer !== id)])].slice(
    0,
    3,
  );
}
