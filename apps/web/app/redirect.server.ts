import { hostedOrigin } from "./origin.server.ts";
import { setResponseHeaders } from "./response-headers.server.ts";

// Only the atlas document has public links. Never replay a form submission,
// forward an OAuth callback, or copy arbitrary query parameters to another host.
const atlasKeys = new Set([
  "journey",
  "step",
  "view",
  "topic",
  "scene",
  "map",
  "site",
  "evidence",
]);

export function redirectApexDocument(request: Request) {
  if (
    process.env.APP_ENV !== "production" ||
    (request.method !== "GET" && request.method !== "HEAD")
  )
    return;

  const source = new URL(request.url);
  if (source.host !== "immuneroutes.org" || source.pathname !== "/") return;

  const target = new URL("/", hostedOrigin("production"));
  for (const [key, value] of source.searchParams)
    if (atlasKeys.has(key)) target.searchParams.append(key, value);

  const headers = new Headers({ Location: target.href });
  setResponseHeaders(headers, "html");
  headers.set("Referrer-Policy", "no-referrer");
  return new Response(null, { status: 308, headers });
}
