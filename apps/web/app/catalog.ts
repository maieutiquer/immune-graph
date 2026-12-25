// Links are validated before lookup. Broken internal references must not
// silently drop a concept or its supporting evidence.
export function requiredItem<T>(items: Record<string, T>, id: string): T {
  const item = items[id];
  if (!Object.hasOwn(items, id) || item === undefined)
    throw new Error("Missing atlas reference");
  return item;
}
