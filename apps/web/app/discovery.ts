export const publicOrigin = "https://www.immuneroutes.org";

export function journeyPath(id: string) {
  return "/?journey=" + encodeURIComponent(id);
}

export function pageMeta(path: string, title: string, description: string) {
  const href = publicOrigin + path;
  const project = ["/about", "/engineering", "/releases"].includes(path);
  const image =
    publicOrigin + (project ? "/project-share.jpg" : "/atlas-share.jpg");
  const alt = project
    ? "Engineering an immune atlas by Daniel Rodriguez, with a helper T cell"
    : "Explore the immune system with Immune Routes, illustrated with a B cell";
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link" as const, rel: "canonical", href },
    { property: "og:image", content: image },
    { property: "og:image:alt", content: alt },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:type", content: "image/jpeg" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: alt },
    { property: "og:url", content: href },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "Immune Routes" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
  ];
}
