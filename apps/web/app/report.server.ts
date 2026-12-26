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
  "logging.googleapis.com/trace": string | undefined;
  release: string | undefined;
}>();

type RequestMetadata = {
  traceparent?: string | undefined;
  cloudTrace?: string | undefined;
  release?: string | undefined;
  project?: string | undefined;
};

// Use only the trace ID for correlation. Callers can supply both headers, so
// never trust them for identity, request uniqueness or sampling decisions.
function readTrace({ traceparent, cloudTrace }: RequestMetadata) {
  const parent =
    /^00-(?!0{32}-)([0-9a-f]{32})-(?!0{16}-)[0-9a-f]{16}-[0-9a-f]{2}$/.exec(
      traceparent ?? "",
    );
  return (
    parent?.[1] ??
    /^(?!0{32})([0-9a-f]{32})(?:\/\d{1,20})?(?:;o=[01])?$/.exec(
      cloudTrace ?? "",
    )?.[1]
  );
}

export function withRequest<T>(
  metadata: RequestMetadata,
  run: (id: string) => T,
) {
  const traceId = readTrace(metadata);
  const requestId = randomUUID();
  const { release, project } = metadata;
  // Match Cloud Run's native request log exactly for Logs Explorer nesting.
  const trace =
    traceId && project && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)
      ? `projects/${project}/traces/${traceId}`
      : traceId;
  return requests.run(
    {
      requestId,
      traceId,
      "logging.googleapis.com/trace": trace,
      release: release && /^[a-f0-9]{40}$/.test(release) ? release : undefined,
    },
    run,
    requestId,
  );
}

function requestOperation(path: string) {
  if (path === "/" || path === "/_.data") return "atlas";
  if (path === "/api/account") return "account";
  if (path === "/readyz") return "readyz";
  if (path.startsWith("/api/auth/")) return "auth";
}

// Cloud Run counts all requests. Keep only a diagnostic example per operation
// per minute on each instance, without logging arbitrary paths or query data.
const nextSlowWarning = new Map<Operation, number>();

export function timeRequest(path: string) {
  const operation = requestOperation(path);
  if (!operation) return;
  // Mail actions intentionally wait four seconds to protect account privacy.
  const threshold = operation === "auth" ? 6000 : 3000;
  const start = performance.now();
  // The response can finish outside the async context of the route.
  const metadata = requests.getStore();
  return (status: number) => {
    if (status < 200 || status >= 400) return;
    const now = performance.now();
    const elapsed = now - start;
    if (elapsed < threshold || now < (nextSlowWarning.get(operation) ?? 0))
      return;
    nextSlowWarning.set(operation, now + 60_000);
    console.warn(
      JSON.stringify({
        severity: "WARNING",
        event: "slow_response",
        operation,
        durationMs: Math.round(elapsed),
        ...metadata,
      }),
    );
  };
}

export function reportAccountWarning(
  ...[event, scope]:
    | ["auth_rate_limited", "ip" | "destination" | "global"]
    | ["auth_mail_reserve" | "auth_mail_exhausted"]
) {
  console.warn(
    JSON.stringify({
      severity: "WARNING",
      event,
      scope,
      ...requests.getStore(),
    }),
  );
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
