import assert from "node:assert/strict";
import test from "node:test";

import { deploymentIdentities, mainRulesMatch } from "./github-policy.mjs";

await test("missing rules need review while malformed responses remain unknown", () => {
  const status = {
    strict_required_status_checks_policy: false,
    required_status_checks: [
      "Application",
      "Terraform",
      "Image and desktop Chrome",
    ].map((context) => ({ context, integration_id: 15368 })),
  };
  const methods = ["rebase"];
  const rules = [
    { type: "required_linear_history" },
    { type: "deletion" },
    { type: "non_fast_forward" },
    {
      type: "pull_request",
      parameters: {
        allowed_merge_methods: methods,
        required_review_thread_resolution: true,
        require_extra_approval_for_unattributed_changes: true,
      },
    },
    { type: "required_status_checks", parameters: status },
    {
      type: "code_scanning",
      parameters: {
        code_scanning_tools: [
          {
            tool: "CodeQL",
            alerts_threshold: "errors",
            security_alerts_threshold: "medium_or_higher",
          },
        ],
      },
    },
  ];
  assert.equal(mainRulesMatch(rules), true);
  for (const omitted of rules) {
    const partial = rules.filter((r) => r !== omitted);
    assert.equal(mainRulesMatch(partial), false);
    if ("parameters" in omitted)
      assert.throws(
        () =>
          mainRulesMatch([
            ...partial,
            { type: omitted.type, parameters: null },
          ]),
        /Expected a JSON object/,
      );
  }
  methods.push("squash");
  assert.equal(mainRulesMatch(rules), false);
  methods.shift();
  assert.equal(mainRulesMatch(rules), false);
  methods[0] = "rebase";
  status.strict_required_status_checks_policy = true;
  assert.equal(mainRulesMatch(rules), false);
});

await test("missing or blank deployment settings need review without exposing values", () => {
  const host = "example.org";
  const variables = Object.entries({
    PUBLIC_HOST: host,
    REGION: "us-central1",
    PROJECT_ID: "project",
    STATE_BUCKET: "bucket",
    WORKLOAD_IDENTITY_PROVIDER: "provider",
    DEPLOY_SERVICE_ACCOUNT: "account",
    MIGRATION_SECRET_VERSION: "4",
    DATABASE_SECRET_VERSION: "1",
    AUTH_SECRET_VERSION: "2",
    GOOGLE_OAUTH_SECRET_VERSION: "3",
  }).map(([name, value]) => ({ name: "GCP_" + name, value }));
  const response = { total_count: 10, variables };
  assert.deepEqual(deploymentIdentities(response, host), [
    "project",
    "bucket",
    "provider",
    "account",
  ]);
  for (const missing of variables) {
    const partial = variables.filter((v) => v !== missing);
    for (const value of ["", "   "]) {
      assert.equal(
        deploymentIdentities(
          {
            ...response,
            variables: [...partial, { name: missing.name, value }],
          },
          host,
        ),
        undefined,
      );
    }
    assert.equal(
      deploymentIdentities({ total_count: 9, variables: partial }, host),
      undefined,
    );
  }
  assert.throws(
    () => deploymentIdentities({ ...response, variables: null }, host),
    /Expected a list of objects/,
  );
});
