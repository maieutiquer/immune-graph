import assert from "node:assert/strict";
import test from "node:test";

import {
  reportAccountWarning,
  reportIncident,
  timeRequest,
  withRequest,
} from "../app/report.server.ts";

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
      withRequest({ cloudTrace: trace }, async (id) => {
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
      {
        ...event,
        requestId: first,
        traceId,
        "logging.googleapis.com/trace": traceId,
      },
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

await test("warnings prefer valid W3C context and discard untrusted metadata", (t) => {
  const logs: string[] = [];
  t.mock.method(console, "warn", (line: string) => logs.push(line));
  const traceId = "a".repeat(32);
  const cloudTrace = "b".repeat(32);
  const release = "c".repeat(40);
  const traceparent = "00-" + traceId + "-0123456789abcdef-01";
  const first = withRequest({ traceparent, cloudTrace, release }, (id) => {
    reportAccountWarning("auth_rate_limited", "ip");
    return id;
  });
  const second = withRequest(
    { traceparent: traceparent + ",private", cloudTrace },
    (id) => {
      reportAccountWarning("auth_mail_reserve");
      return id;
    },
  );
  const expected: object[] = [
    {
      severity: "WARNING",
      event: "auth_rate_limited",
      scope: "ip",
      requestId: first,
      release,
      traceId,
      "logging.googleapis.com/trace": traceId,
    },
    {
      severity: "WARNING",
      event: "auth_mail_reserve",
      requestId: second,
      traceId: cloudTrace,
      "logging.googleapis.com/trace": cloudTrace,
    },
  ];
  for (const invalid of [
    traceparent.replace(traceId, "0".repeat(32)),
    traceparent.replace("0123456789abcdef", "0".repeat(16)),
    traceparent + "private",
    "00-" + traceId,
  ]) {
    const requestId = withRequest(
      {
        traceparent: invalid,
        cloudTrace: "0".repeat(32),
        release: release + "private",
      },
      (id) => {
        reportAccountWarning("auth_mail_exhausted");
        return id;
      },
    );
    expected.push({
      severity: "WARNING",
      event: "auth_mail_exhausted",
      requestId,
    });
  }
  assert.deepEqual(
    logs.map((line) => JSON.parse(line)),
    expected,
  );
});

await test("slow examples keep the original request, respect mail timing and limit volume by operation", (t) => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const logs: string[] = [];
  t.mock.method(console, "warn", (line: string) => logs.push(line));
  for (const path of [
    "/health",
    "/private",
    "/api/account/private",
    "/api/authentic",
  ])
    assert.equal(timeRequest(path), undefined);
  const { requestId, finish } = withRequest({}, (requestId) => ({
    requestId,
    finish: timeRequest("/_.data"),
  }));
  const auth = () => timeRequest("/api/auth/private");
  const mail = auth();
  const slow = auth();
  const fast = timeRequest("/");
  const duplicate = timeRequest("/");
  const rejected = timeRequest("/readyz");
  const failed = timeRequest("/api/account");
  assert.ok(rejected && failed && fast && duplicate && mail);
  now = 2999;
  fast(200);
  now = 4000;
  mail(200);
  rejected(403);
  failed(503);
  const ready = timeRequest("/readyz");
  const account = timeRequest("/api/account");
  withRequest({}, () => finish?.(200));
  now = 6000;
  slow?.(302);
  now = 7000;
  ready?.(200);
  account?.(200);
  now = 63999;
  duplicate(200);
  const next = timeRequest("/");
  now += 3000;
  next?.(200);
  assert.deepEqual(
    logs.map((line) => JSON.parse(line)),
    [
      {
        severity: "WARNING",
        event: "slow_response",
        operation: "atlas",
        durationMs: 4000,
        requestId,
      },
      {
        severity: "WARNING",
        event: "slow_response",
        operation: "auth",
        durationMs: 6000,
      },
      {
        severity: "WARNING",
        event: "slow_response",
        operation: "readyz",
        durationMs: 3000,
      },
      {
        severity: "WARNING",
        event: "slow_response",
        operation: "account",
        durationMs: 3000,
      },
      {
        severity: "WARNING",
        event: "slow_response",
        operation: "atlas",
        durationMs: 3000,
      },
    ],
  );
});
