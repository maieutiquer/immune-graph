export const publicOrigin = "https://www.immuneroutes.org";

export function journeyPath(id: string) {
  return "/?journey=" + encodeURIComponent(id);
}

export function pageMeta(path: string, title: string, description: string) {
  const href = publicOrigin + path;
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link" as const, rel: "canonical", href },
    { property: "og:url", content: href },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "Immune Routes" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
  ];
}
