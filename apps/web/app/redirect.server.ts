import { hostedOrigin } from "./origin.server.ts";
import { setResponseHeaders } from "./response-headers.server.ts";

// Only the atlas and claim links take parameters. Never replay a form submission,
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
  if (source.host !== "immuneroutes.org") return;

  const target = new URL("/", hostedOrigin("production"));
  if (source.pathname === "/") {
    for (const [key, value] of source.searchParams)
      if (atlasKeys.has(key)) target.searchParams.append(key, value);
  } else {
    // The consent switch must read the atlas origin's local storage.
    let path: string;
    try {
      path = decodeURI(source.pathname).toLowerCase();
    } catch {
      return;
    }
    const notice =
      /^\/(privacy|terms|contact|science|evidence|guide|about|engineering|releases)\/*$/.exec(
        path,
      );
    if (!notice) return;
    target.pathname = "/" + notice[1];
    const claim = source.searchParams.get("claim");
    if (target.pathname === "/evidence" && claim && /^C-\d{3,}$/.test(claim))
      target.searchParams.set("claim", claim);
  }

  const headers = new Headers({ Location: target.href });
  setResponseHeaders(headers, "html");
  headers.set("Referrer-Policy", "no-referrer");
  return new Response(null, { status: 308, headers });
}
