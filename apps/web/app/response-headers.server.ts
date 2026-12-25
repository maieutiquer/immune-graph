import { hostedOrigin } from "./origin.server.ts";

export function allowCompression(
  path: string,
  setsCookie: boolean,
  cacheControl: string,
) {
  return (
    !path.startsWith("/api/") &&
    !setsCookie &&
    !/\bprivate\b/i.test(cacheControl)
  );
}

export function setBaselineHeaders(headers: Pick<Headers, "set">) {
  // Cloud Run terminates HTTPS. Only the configured deployments use HSTS.
  if (hostedOrigin(process.env.APP_ENV))
    headers.set("Strict-Transport-Security", "max-age=31536000");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
}

export function setResponseHeaders(headers: Headers, kind: "html" | "account") {
  setBaselineHeaders(headers);
  headers.set(
    "Referrer-Policy",
    kind === "html" ? "strict-origin-when-cross-origin" : "no-referrer",
  );
  headers.set(
    "Cache-Control",
    kind === "html" ? "no-store" : "private, no-store",
  );
}

export function reply(data: unknown, status = 200) {
  const response = Response.json(data, { status });
  setResponseHeaders(response.headers, "account");
  return response;
}
