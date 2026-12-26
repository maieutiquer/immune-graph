import { normalizeLabel } from "@repo/knowledge-base/model";

import type { evidenceIndex } from "./evidence.server.ts";

export type RecordItem = ReturnType<typeof evidenceIndex>[number];

function words(item: RecordItem) {
  switch (item.category) {
    case "Claims":
      return [
        item.claim.source,
        item.claim.locator,
        item.claim.limit,
        item.claim.url,
      ];
    case "Topics":
      return [item.description, item.kind, ...item.aliases];
    case "Quizzes":
      return [item.prompt, ...item.options, item.explanation];
    case "Connections":
      return [item.from, item.to];
    case "Anatomy":
      return [
        item.description,
        ...item.regions.flatMap((r) => [r.label, ...r.topics]),
      ];
    case "Mechanisms":
      return [
        item.description,
        ...item.actors.flatMap((a) => [a.title, a.name, a.detail]),
      ];
  }
}

function normalize(value: string) {
  return normalizeLabel(
    value.normalize("NFD").replace(/\p{M}/gu, "").replaceAll("’", "'"),
  );
}

export function searchable(items: RecordItem[]) {
  // A paper can support a topic without using the same name or abbreviation.
  const topicNames = new Map<string, string[]>();
  for (const item of items) {
    if (item.category !== "Topics") continue;
    for (const id of item.claims) {
      const names = topicNames.get(id) ?? [];
      names.push(item.title, ...item.aliases);
      topicNames.set(id, names);
    }
  }
  return items.map((item) => ({
    item,
    exact: [
      item.id,
      item.title,
      ...(item.category === "Topics" ? item.aliases : []),
    ].map(normalize),
    terms: normalize(
      [
        item.id,
        item.title,
        ...words(item),
        ...("claims" in item ? item.claims : (topicNames.get(item.id) ?? [])),
      ].join("\n"),
    ),
  }));
}

export function search(index: ReturnType<typeof searchable>, input: string) {
  const query = normalize(input);
  const first: RecordItem[] = [];
  const rest: RecordItem[] = [];
  for (const { item, exact, terms } of index) {
    if (query && exact.includes(query)) first.push(item);
    else if (terms.includes(query)) rest.push(item);
  }
  return first.concat(rest);
}
