import assert from "node:assert/strict";
import test from "node:test";

import { reportIncident, withRequest } from "../app/report.server.ts";

await test("only known error classes, codes and request metadata reach incident logs", async (t) => {
  const logs: string[] = [];
  t.mock.method(console, "error", (line: string) => logs.push(line));
  const traceId = "0123456789abcdef0123456789abcdef";
  const secret =
    "postgres://user:password@db/db?token=private&email=alice@example.org";
  const cause = Object.assign(new Error(secret), { code: "42501" });
  const error = Object.assign(new TypeError(secret, { cause }), {
    name: secret,
    stack: secret,
    code: secret,
  });
  const [first, second] = await Promise.all(
    [traceId + "/42;o=1", traceId + "/" + secret].map((trace) =>
      withRequest(trace, async (id) => {
        await Promise.resolve();
        reportIncident("auth_service_error", "account", error);
        return id;
      }),
    ),
  );
  assert.ok(first && second);
  assert.notEqual(first, second);
  const event = {
    severity: "ERROR",
    "@type":
      "type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent",
    event: "auth_service_error",
    message: "Authentication service unavailable",
    operation: "account",
    errorClass: "TypeError",
    errorCode: "42501",
  };
  assert.deepEqual(
    logs.map((line) => JSON.parse(line)),
    [
      { ...event, requestId: first, traceId },
      { ...event, requestId: second },
    ],
  );
  reportIncident("auth_service_error", "auth", { name: secret, code: "42501" });
  const accessor = Object.defineProperty(new Error(secret), "code", {
    get() {
      throw new Error(secret);
    },
  });
  reportIncident("auth_service_error", "auth", accessor);
  assert.equal(logs.length, 4);
  assert.doesNotMatch(logs.join(""), /postgres:|password|token|alice/);
  assert.doesNotMatch(logs[2] ?? "", /traceId|requestId|errorCode|errorClass/);
});
