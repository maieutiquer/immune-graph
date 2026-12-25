import assert from "node:assert/strict";
import test from "node:test";

import { exportJWK, generateKeyPair, SignJWT } from "jose";

import { allowedProbe } from "../app/readiness.server.ts";
import { loader } from "../app/routes/readyz.ts";

await test("only the correct main workflow can wake the hosted database", async (t) => {
  process.env.APP_ENV = "staging";
  const url = "https://staging.immuneroutes.org/readyz";
  const issuer = "https://token.actions.githubusercontent.com";
  const repository = "maieutiquer/immune-routes";
  const path = repository + "/.github/workflows/";
  const ref = "refs/heads/main";
  const base = {
    iss: issuer,
    aud: url,
    repository,
    ref,
    repository_id: "1510116203",
    repository_owner_id: "1476049",
    workflow_ref: path + "availability.yml@" + ref,
    event_name: "schedule",
  };
  const release = {
    workflow_ref: path + "deploy.yml@" + ref,
    job_workflow_ref: path + "release.yml@" + ref,
    environment: "staging",
    event_name: "workflow_dispatch",
  };
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const impostor = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "fixture" };
  const server = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ keys: [jwk] }),
  );
  const sign = async (changes = {}, key = privateKey) => {
    const now = Math.floor(Date.now() / 1000);
    const token = await new SignJWT({
      ...base,
      iat: now,
      nbf: now,
      exp: now + 300,
      ...changes,
    })
      .setProtectedHeader({ alg: "RS256", kid: "fixture" })
      .sign(key);
    return new Request(url, { headers: { "X-Readiness-Token": token } });
  };
  const incidents = t.mock.method(console, "error", () => {});
  assert.equal((await loader({ request: new Request(url) })).status, 403);
  assert.equal(server.mock.callCount(), 0);
  assert.equal(await allowedProbe(await sign()), true);
  assert.equal(
    await allowedProbe(await sign({ event_name: "workflow_dispatch" })),
    true,
  );
  assert.equal(await allowedProbe(await sign(release)), true);
  assert.equal(await allowedProbe(await sign({}, impostor.privateKey)), false);
  for (const changes of [
    { iss: "https://issuer.invalid" },
    { aud: "https://www.immuneroutes.org/readyz" },
    { repository: "other/repo" },
    { repository_id: "1" },
    { repository_owner_id: "1" },
    { ref: "refs/heads/untrusted" },
    { event_name: "pull_request" },
    { exp: 1 },
    { iat: 1 },
    { nbf: Date.now() },
    { ...release, environment: "production" },
    { ...release, job_workflow_ref: "untrusted" },
    { ...release, event_name: "schedule" },
  ])
    assert.equal((await loader({ request: await sign(changes) })).status, 403);
  assert.equal(server.mock.callCount(), 1);
  assert.equal(
    server.mock.calls[0]?.arguments[0],
    issuer + "/.well-known/jwks",
  );
  assert.equal(incidents.mock.callCount(), 0);
});
