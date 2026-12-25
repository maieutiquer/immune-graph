import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

const messages = {
  auth_service_error: "Authentication service unavailable",
  auth_budget_exhausted: "Shared authentication or mail limit reached",
  email_delivery_error: "Account email delivery failed",
  atlas_error: "Atlas request failed",
  readiness_error: "Readiness check failed",
};
type Operation =
  | "atlas"
  | "http"
  | "account"
  | "auth"
  | "callback"
  | "passkey"
  | "database"
  | "readyz"
  | "schema";

const requests = new AsyncLocalStorage<{
  requestId: string;
  traceId: string | undefined;
}>();

export function withRequest<T>(
  trace: string | undefined,
  run: (id: string) => T,
) {
  // Treat incoming trace context as untrusted correlation metadata only.
  const traceId = /^([0-9a-f]{32})(?:\/\d{1,20})?(?:;o=[01])?$/.exec(
    trace ?? "",
  )?.[1];
  const requestId = randomUUID();
  return requests.run({ requestId, traceId }, run, requestId);
}

const codes = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "ETIMEDOUT",
  "23503",
  "23505",
  "28P01",
  "40001",
  "40P01",
  "42501",
  "42703",
  "42P01",
  "53300",
  "57014",
  "57P01",
]);

function knownCode(error: unknown) {
  if (!(error instanceof Error)) return;
  const code: unknown = Object.getOwnPropertyDescriptor(error, "code")?.value;
  if (typeof code === "string" && codes.has(code)) return code;
}

function knownClass(error: unknown) {
  if (error instanceof TypeError) return "TypeError";
  if (error instanceof SyntaxError) return "SyntaxError";
  if (error instanceof RangeError) return "RangeError";
  if (error instanceof Error) return "Error";
}

// pg removes a disconnected idle client. Its socket can still carry the
// context of an earlier request, so do not associate this warning with it.
export function reportIdleDisconnect(error: unknown) {
  console.warn(
    JSON.stringify({
      severity: "WARNING",
      event: "idle_database_disconnect",
      errorClass: knownClass(error),
      errorCode: knownCode(error),
    }),
  );
}

// Never serialize thrown values, even error.name, stacks or nested messages.
// Drivers and auth providers can include SQL, URLs, credentials and user input.
export function reportIncident(
  event: keyof typeof messages,
  operation?: Operation,
  error?: unknown,
) {
  const cause: unknown =
    error instanceof Error
      ? Object.getOwnPropertyDescriptor(error, "cause")?.value
      : undefined;
  console.error(
    JSON.stringify({
      severity: "ERROR",
      "@type":
        "type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent",
      event,
      message: messages[event],
      operation,
      errorClass: knownClass(error),
      errorCode: knownCode(error) ?? knownCode(cause),
      ...requests.getStore(),
    }),
  );
}
