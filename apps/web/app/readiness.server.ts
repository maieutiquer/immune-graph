import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";

import { hostedOrigin } from "./origin.server.ts";

const issuer = "https://token.actions.githubusercontent.com";
const repository = "maieutiquer/immune-routes";
const workflows = repository + "/.github/workflows/";
const main = "refs/heads/main";

// Share successful key fetches and suppress repeated failures during outages.
// The request cannot choose the issuer, key server or audience.
let retryAt = 0;
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks"), {
  timeoutDuration: 3000,
  [customFetch]: async (url, init) => {
    if (Date.now() < retryAt) throw new Error("Key server unavailable");
    retryAt = Date.now() + 10_000;
    return fetch(url, init);
  },
});

export async function allowedProbe(request?: Request) {
  const environment = process.env.APP_ENV;
  if (environment === "local") return true;
  const origin = hostedOrigin(environment);
  const token = request?.headers.get("X-Readiness-Token");
  if (!origin || !token || token.length > 8192) return false;

  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      audience: origin + "/readyz",
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "nbf"],
      maxTokenAge: "5m",
    });
    if (
      payload.repository !== repository ||
      payload.repository_id !== "1510116203" ||
      payload.repository_owner_id !== "1476049" ||
      payload.ref !== main
    )
      return false;
    if (payload.workflow_ref === workflows + "availability.yml@" + main)
      return (
        payload.event_name === "schedule" ||
        payload.event_name === "workflow_dispatch"
      );

    return (
      payload.event_name === "workflow_dispatch" &&
      payload.environment === environment &&
      payload.workflow_ref === workflows + "deploy.yml@" + main &&
      payload.job_workflow_ref === workflows + "release.yml@" + main
    );
  } catch {
    // No incident on arbitrary bearer input. The trusted probe reports failure.
    return false;
  }
}
