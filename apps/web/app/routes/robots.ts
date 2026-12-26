import { publicOrigin } from "../discovery";

export function loader() {
  return new Response(
    [
      "User-agent: *",
      "Disallow: /api/",
      "Disallow: /repository/",
      "Disallow: /health",
      "Disallow: /readyz",
      "",
      "Sitemap: " + publicOrigin + "/sitemap.xml",
      "",
    ].join("\n"),
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}
