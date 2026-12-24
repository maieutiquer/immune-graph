// react-router-serve reads the server build at startup. Override only its HTTPS
// action allowlist so the same immutable build can run in either environment.
import { hostedOrigin } from "./app/origin.server.ts";

// fallow-ignore-next-line unresolved-import -- React Router emits this module after lint on a clean build.
export * from "./build/server/index.js";

const origin = hostedOrigin(process.env.APP_ENV);
if (
  process.env.APP_ENV !== "local" &&
  (!origin || origin !== process.env.BETTER_AUTH_URL)
)
  throw new Error("Check APP_ENV and BETTER_AUTH_URL");

export const allowedActionOrigins = origin ? [new URL(origin).host] : [];
