import { studies } from "@repo/knowledge-base";

import { journeyPath, publicOrigin } from "../discovery";

export function loader() {
  const paths = [
    "/",
    "/guide",
    "/about",
    "/engineering",
    "/releases",
    "/science",
    "/evidence",
    "/contact",
    "/privacy",
    "/terms",
    ...studies.map(({ id }) => journeyPath(id)),
  ];
  return new Response(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...paths.map((path) => `  <url><loc>${publicOrigin}${path}</loc></url>`),
      "</urlset>",
      "",
    ].join("\n"),
    {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}
