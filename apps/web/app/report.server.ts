// Fixed strings only. Keep URLs, request bodies, account identifiers and tokens
// out of Cloud Error Reporting and notification emails.
const messages = {
  auth_service_error: "Authentication service unavailable",
  auth_budget_exhausted: "Shared authentication or mail limit reached",
  email_delivery_error: "Account email delivery failed",
  atlas_error: "Atlas request failed",
};

export function reportIncident(event: keyof typeof messages) {
  console.error(
    JSON.stringify({
      severity: "ERROR",
      "@type":
        "type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent",
      event,
      message: messages[event],
    }),
  );
}
