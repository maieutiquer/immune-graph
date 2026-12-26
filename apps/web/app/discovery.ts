import type { Claim, Entry } from "@repo/knowledge-base";
import type { MetaDescriptor } from "react-router";

export const publicOrigin = "https://www.immuneroutes.org";

export function journeyPath(id: string) {
  return "/?journey=" + encodeURIComponent(id);
}

const site = {
  "@type": "WebSite",
  "@id": publicOrigin + "/#website",
  name: "Immune Routes",
  url: publicOrigin + "/",
  inLanguage: "en",
};

export function learningResource(
  topics: readonly string[],
  entries: Record<string, Entry>,
) {
  return {
    "@type": ["WebPage", "LearningResource"],
    learningResourceType: "Interactive lesson",
    educationalUse: "Self-study",
    about: topics.map((id) => ({
      "@type": "DefinedTerm",
      "@id": publicOrigin + "/#term-" + id,
      name: entries[id]!.title,
      url: publicOrigin + "/?map=focus&topic=" + encodeURIComponent(id),
    })),
  };
}

// Source labels cover textbooks, research papers and public information pages.
// Keep the locator and scope together in the visible evidence index.
export function citation(claim: Claim) {
  return { "@type": "CreativeWork", name: claim.source, url: claim.url };
}

type PageDetails = {
  "@type"?: string | string[];
  about?: ReturnType<typeof learningResource>["about"];
  learningResourceType?: string;
  educationalUse?: string;
  citation?: ReturnType<typeof citation>[];
  mainEntity?: {
    "@type": "ItemList";
    itemListElement: {
      "@type": "ListItem";
      position: number;
      name: string;
      url: string;
    }[];
  };
};

export function pageMeta(
  path: string,
  title: string,
  description: string,
  details: PageDetails = {},
): MetaDescriptor[] {
  const href = publicOrigin + path;
  const image = publicOrigin + "/atlas-share.jpg";
  const alt =
    "Explore the immune system with Immune Routes, illustrated with a B cell";
  const page = {
    "@type": "WebPage",
    "@id": href + "#page",
    url: href,
    name: title,
    description,
    inLanguage: "en",
    isPartOf: { "@id": site["@id"] },
    ...details,
  };
  return [
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@graph": path === "/" ? [site, page] : [page],
      },
    },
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
