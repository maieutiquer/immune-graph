import { randomBytes } from "node:crypto";
import { PassThrough } from "node:stream";

import { createReadableStreamFromReadable } from "@react-router/node";
import { isbot } from "isbot";
import {
  renderToPipeableStream,
  type RenderToPipeableStreamOptions,
} from "react-dom/server";
import {
  type EntryContext,
  type HandleErrorFunction,
  isRouteErrorResponse,
  ServerRouter,
} from "react-router";

import { captureURL } from "./analytics";
import { closeServices } from "./auth.server";
import { features } from "./features.server";
import { hostedOrigin } from "./origin.server";
import { redirectApexDocument } from "./redirect.server";
import { reportIncident, timeRequest, withRequest } from "./report.server";
import {
  allowCompression,
  setBaselineHeaders,
  setResponseHeaders,
} from "./response-headers.server";

// The HTTP listener uses the same service pool and request context as the routes.
// fallow-ignore-next-line unused-export -- server.mjs consumes this through the generated build.
export const httpRuntime = {
  allowCompression,
  closeServices,
  hostedOrigin,
  reportIncident,
  timeRequest,
  withRequest,
  setBaselineHeaders,
};

export const streamTimeout = 5_000;

function report(error: unknown, request: Request) {
  if (request.signal.aborted) return;
  // A missing public URL is not a service incident.
  if (isRouteErrorResponse(error) && error.status === 404) return;
  if (import.meta.env.DEV) {
    console.error(error);
    return;
  }
  reportIncident("atlas_error", "atlas", error);
}

export const handleError: HandleErrorFunction = (error, { request }) =>
  report(error, request);

export default function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
) {
  const redirect = redirectApexDocument(request);
  if (redirect) return redirect;

  const nonce = randomBytes(18).toString("base64");
  if (import.meta.env.PROD) {
    responseHeaders.set(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self' 'nonce-" + nonce + "'",
        ...(features.analytics ? ["connect-src 'self' " + captureURL] : []),
        "style-src 'self'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        ...(hostedOrigin(process.env.APP_ENV)
          ? ["upgrade-insecure-requests"]
          : []),
      ].join("; "),
    );
    setResponseHeaders(responseHeaders, "html");
  }
  // https://httpwg.org/specs/rfc9110.html#HEAD
  if (request.method.toUpperCase() === "HEAD") {
    return new Response(null, {
      status: responseStatusCode,
      headers: responseHeaders,
    });
  }

  return new Promise<Response>((resolve, reject) => {
    let shellRendered = false;
    let userAgent = request.headers.get("user-agent");

    // Ensure requests from bots and SPA Mode renders wait for all content to load before responding
    // https://react.dev/reference/react-dom/server/renderToPipeableStream#waiting-for-all-content-to-load-for-crawlers-and-static-generation
    let readyOption: keyof RenderToPipeableStreamOptions =
      (userAgent && isbot(userAgent)) || routerContext.isSpaMode
        ? "onAllReady"
        : "onShellReady";

    // Abort the rendering stream after the `streamTimeout` so it has time to
    // flush down the rejected boundaries
    let timeoutId: ReturnType<typeof setTimeout> | undefined = setTimeout(
      () => abort(),
      streamTimeout + 1000,
    );

    const { pipe, abort } = renderToPipeableStream(
      <ServerRouter context={routerContext} url={request.url} nonce={nonce} />,
      {
        nonce,
        [readyOption]() {
          shellRendered = true;
          const body = new PassThrough({
            final(callback) {
              // Clear the timeout to prevent retaining the closure and memory leak
              clearTimeout(timeoutId);
              timeoutId = undefined;
              callback();
            },
          });
          const stream = createReadableStreamFromReadable(body);

          responseHeaders.set("Content-Type", "text/html");

          pipe(body);

          resolve(
            new Response(stream, {
              headers: responseHeaders,
              status: responseStatusCode,
            }),
          );
        },
        onShellError(error: unknown) {
          clearTimeout(timeoutId);
          reject(error);
        },
        onError(error: unknown) {
          responseStatusCode = 500;
          // Log streaming rendering errors from inside the shell.  Don't log
          // errors encountered during initial shell rendering since they'll
          // reject and get logged in handleDocumentRequest.
          if (shellRendered) {
            report(error, request);
          }
        },
      },
    );
  });
}
