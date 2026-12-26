import { writeSync } from "node:fs";
import { createServer } from "node:http";

import { createRequestHandler } from "@react-router/express";
import compression from "compression";
import express from "express";
import onHeaders from "on-headers";

// Do not inspect a thrown value or resume execution after an uncaught error.
// A synchronous write survives immediate exit even when stderr is a pipe.
function fatal() {
  try {
    writeSync(
      2,
      '{"severity":"ERROR","@type":"type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent","event":"atlas_error","message":"Fatal server error","operation":"http"}\n',
    );
  } finally {
    process.exit(1);
  }
}
process.on("uncaughtException", fatal);
process.on("unhandledRejection", fatal);

// The generated module exists only after the build. Check the listener against
// the source contract even in a clean checkout, then exercise the real image.
/** @type {import("react-router").ServerBuild & {
 *   entry: { module: { httpRuntime: typeof import("./app/entry.server").httpRuntime } }
 * }} */
const build = await import(
  new URL("./build/server/index.js", import.meta.url).href
);
const {
  allowCompression,
  closeServices,
  hostedOrigin,
  reportIncident,
  setBaselineHeaders,
  timeRequest,
  withRequest,
} = build.entry.module.httpRuntime;

const { APP_ENV, BETTER_AUTH_URL, HOST, PORT } = process.env;
const origin = hostedOrigin(APP_ENV);
if (APP_ENV !== "local" && (!origin || origin !== BETTER_AUTH_URL))
  throw new Error("Check APP_ENV and BETTER_AUTH_URL");

// Use the same immutable build in both environments. Only the configured
// HTTPS origin can submit actions, regardless of Host or proxy headers.
const publicHost = origin && new URL(origin).host;
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  // The adapter appends route headers. Set the common policy exactly once
  // on the wire, including for static responses and early failures.
  onHeaders(res, () => {
    setBaselineHeaders(res);
    if (!res.hasHeader("Content-Security-Policy"))
      res.set(
        "Content-Security-Policy",
        "default-src 'none'; frame-ancestors 'none'; sandbox",
      );
    if (closing) res.set("Connection", "close");
    if (APP_ENV !== "production" || req.hostname !== publicHost)
      res.set("X-Robots-Tag", "noindex");
  });
  next();
});
app.use(
  compression({
    filter(req, res) {
      return (
        allowCompression(
          req.path,
          res.hasHeader("Set-Cookie"),
          String(res.getHeader("Cache-Control")),
        ) && compression.filter(req, res)
      );
    },
  }),
);
app.use(
  "/assets",
  express.static("build/client/assets", {
    immutable: true,
    maxAge: "1y",
    redirect: false,
  }),
);
app.use(express.static("build/client", { redirect: false }));
// Once it finds a file, serve-static forwards failed preconditions and
// unsatisfiable ranges as errors. Preserve the status and Content-Range.
/** @type {import("express").ErrorRequestHandler} */
const staticError = (error, _req, res, next) => {
  if (
    !res.headersSent &&
    (error.statusCode === 412 || error.statusCode === 416)
  ) {
    res.set("Cache-Control", "no-store").status(error.statusCode).end();
    return;
  }
  next(error);
};
app.use(staticError);

// Cloud Run already creates request logs. Don't duplicate URLs (including
// OAuth codes and state) in the container's stdout or error handler.
app.use((req, res, next) =>
  withRequest(
    {
      traceparent: req.get("traceparent"),
      cloudTrace: req.get("X-Cloud-Trace-Context"),
      release: process.env.RELEASE_SHA,
      project: process.env.GOOGLE_CLOUD_PROJECT,
    },
    (id) => {
      res.set("X-Request-ID", id);
      const finish = timeRequest(req.path);
      if (finish) res.once("finish", () => finish(res.statusCode));
      next();
    },
  ),
);
app.use(
  createRequestHandler({
    build: {
      ...build,
      allowedActionOrigins: publicHost ? [publicHost] : [],
    },
    mode: "production",
  }),
);
/** @type {import("express").ErrorRequestHandler} */
const httpError = (error, _req, res, _next) => {
  reportIncident("atlas_error", "http", error);
  if (res.headersSent) res.destroy();
  else res.set("Cache-Control", "no-store").status(500).end();
};
app.use(httpError);

const server = createServer(
  {
    headersTimeout: 10_000,
    requestTimeout: 30_000,
    keepAliveTimeout: 5_000,
  },
  app,
);
const port = Number(PORT ?? 3000);
server.listen(port, HOST ?? "127.0.0.1", () => {
  console.log("Listening at http://" + (HOST ?? "127.0.0.1") + ":" + port);
});
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  setTimeout(() => process.exit(1), 9000).unref();
  server.close(() => {
    closeServices().catch((error) => {
      reportIncident("auth_service_error", "database", error);
      process.exitCode = 1;
    });
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
