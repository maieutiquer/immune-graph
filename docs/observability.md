# Observability for Immune Routes

A successful HTTP response can hide a failure. For example, the [Google callback](../apps/web/app/routes/auth.ts) redirects the browser back to the atlas even if the account service throws. The user sees a sign-in failure, the traffic chart counts a 3xx response, and the application records `auth_service_error`. The [container test](../scripts/test-response.mjs) exercises that case with synthetic data on both hosted configurations.

## Trace a request

Ask for the approximate UTC time, action and, if available, the response's `X-Request-ID`. Avoid screenshots of network panels, full URLs, headers and account details. In the affected project, narrow the Logs Explorer time range and substitute the server-generated UUID below.

```text
resource.type="cloud_run_revision"
resource.labels.service_name="immune-routes"
jsonPayload.requestId="00000000-0000-4000-8000-000000000000"
```

1. Check the event, operation and any allowlisted error code. Match `jsonPayload.release` to the source commit and `resource.labels.revision_name` to the deployment. Compare with [Deploy](https://github.com/maieutiquer/immune-routes/actions/workflows/deploy.yml) before considering [rollback](./operations.md#triage).
2. Follow the [trace field](https://docs.cloud.google.com/trace/docs/trace-log-integration) to related entries. The [reporter](../apps/web/app/report.server.ts) prefers a valid version 00 [traceparent](https://docs.cloud.google.com/trace/docs/trace-context) and falls back to X-Cloud-Trace-Context. The native trace value uses the same project-qualified form as Cloud Run's request log. On older revisions search for the trace ID suffix to find both forms. Clients can reuse IDs. Confirm the request ID, revision and time. [Cloud Run traces](https://docs.cloud.google.com/run/docs/trace) are sampled. A missing span is normal.
3. No match? Ordinary fast responses have no application event. Check the dashboard and the public and database probes. The OAuth exclusion drops callback access logs with a query from the default sink. Idle database disconnects and process crashes intentionally carry no request ID.

Application events omit paths, query strings, form data, quiz answers, cookies, addresses, stacks and exception messages. Platform request logs can still contain URLs and IPs. Correlation makes those records easier to find. Restrict access and keep all identifiers, exports and incident evidence private.

## Read the dashboard

The [Terraform dashboard](../infrastructure/terraform/bootstrap/monitoring.tf) follows the [four golden signals](https://sre.google/sre-book/monitoring-distributed-systems/). Start with effects on users. Use capacity to explain them.

Cloud Run's request count covers traffic reaching the revision. Requests rejected before reaching an instance can be missing, including during saturation. Check the external probes alongside service metrics.

| Signal | Question to answer |
| --- | --- |
| Traffic and errors | Did the request mix change? Compare 5xx counts by revision with traffic by response class. Inspect application failures and mail limits even when 5xx counts are flat. |
| Latency | Did p95 rise for successful requests or just errors? The [Cloud Run metric](https://docs.cloud.google.com/monitoring/api/metrics_gcp_p_z#run) excludes startup. Check cold starts separately. The existing alert pools response classes and includes intentionally delayed mail requests. |
| Saturation | Compare memory and peak active concurrency by revision with instance count and the [service limits](../infrastructure/terraform/service/service.tf) of 512 MiB, 40 concurrent requests per instance and two instances. Inspect Neon and pool waits separately if accounts slow down first. An idle disconnect alone does not establish an outage. |

`slow_response` samples completed 2xx and 3xx responses from dynamic middleware entry to Node's response finish. This includes application and streaming time, excluding browser rendering and network delivery to the reader. Atlas documents and data requests, accounts and readiness use a three-second threshold. Auth uses six seconds to accommodate the four-second mail delay. Each process emits at most one example per operation per minute. Restarts reset the limit. Use metrics for counts and percentiles.

## Verify before promotion

- **Locally** run `pnpm run check`, `pnpm run check:infra`, `pnpm run test:email` and `pnpm run test:container --browser`. The tests cover malformed headers, concurrent context isolation, response timing, warning limits, dashboard scope and a callback incident with a synthetic secret. The [Chrome release check](../apps/web/scripts/check-release.ts) also checks hydration and navigation on deployment. The optional browser signal counts affected visits without capturing exception contents.
- **In staging** review the [bootstrap plan](../HOSTING.md#infrastructure-review) and deploy through the normal workflow. Confirm both capacity charts populate after traffic. During a controlled synthetic account drill, use a retained request such as a rate-limited test sign-in. Match the response ID to the warning, check the release, then compare the warning’s trace field with the platform request’s trace field. Verify nesting in Logs Explorer. Check the callback exclusion separately. Inspect all sinks and alert destinations for synthetic markers, then confirm normal service and [notification delivery](../HOSTING.md#monitoring-rollout). Mock plans cannot prove these results.
- **Before charging customers** collect a 28-day production baseline. Start with a provisional internal objective of 99.9% of completed public HTTPS uptime checks passing across locations. Divide passing executions by total executions, report gaps separately and investigate missing probes. This measures probe success. A passing health check can still coincide with a broken sign-in or checkout. Review any exhausted [error budget](https://sre.google/workbook/implementing-slos/) before shipping features. Validate account access separately and add reconciliation for paid entitlements as part of [checkout](./launch.md#customer-commitments).

## Voluntary usage sharing

In **Help and about**, **Share usage data** starts off. A reader can turn it off there at any time. A browser privacy signal (Do Not Track or Global Privacy Control) or unavailable storage prevents capture. A detected privacy signal also clears the saved opt-in when storage is accessible. The choice belongs to the browser on that origin. Signing in does not sync it to other devices. The app stores a preference only. Reloading creates a new random visit ID.

The [capture client](../apps/web/app/analytics.ts) sends only fixed event names, a public project token, a random ID, the deployment environment and two privacy flags to the [US capture endpoint](https://posthog.com/docs/api/capture). The request omits credentials and referrer. The receiving service sees network metadata, including the IP address. Keep **Discard client IP data** enabled. Person processing and GeoIP enrichment are disabled per event. No remote scripts, autocapture, session recordings, account IDs, URLs, answers or text from exceptions are needed.

| Event | First occurrence during a consenting visit |
| --- | --- |
| `atlas_opened` | Atlas is active outside the account panel, including after enabling sharing. |
| `journey_started` | Reader explicitly navigates to a journey or step. A deep link can skip this. |
| `quiz_viewed` | Quiz is visible. |
| `quiz_submitted` | Server returns feedback. A failed request and a retry count at most once together. |
| `evidence_opened` | Reader uses the evidence button. |
| `browser_error` | An uncaught error or unhandled rejection occurs outside the account panel. This measures affected visits, without a stack or message. |

In [PostHog funnels](https://posthog.com/docs/product-analytics/funnels), filter all steps by `environment = production`. Use the first four events in order. Count distinct IDs and treat the result as opt-in visits, including at most one completion per visit even if several journeys were attempted. Keep direct quiz visits and evidence use as separate trends. Compare visits affected by browser errors to atlas opens. A missing event can mean blocking, delivery failure or withdrawal. Keep billing and entitlements independent of these counts.

### Rollout and shutdown

The repository Actions variable `POSTHOG_PROJECT_TOKEN` is the browser-public `phc_` project value. It is visible in the page and Terraform state. Never supply a personal or secret API key. The release workflow injects it at runtime through the service plan. Use one free project with a mandatory environment filter on reports. Clearing the variable and redeploying removes the switch and extra CSP destination. The same image works without any configuration.

Use the [intercepted browser test](../apps/web/tests/analytics.spec.ts) in CI. In staging, compare the network before and after consent, try a quiz, check the event fields in PostHog, then withdraw consent and reload. Never send real test answers or identities to the analytics service. The [privacy tests](../apps/web/tests/analytics.test.ts) exercise browser signals, storage denial and delivery failure.

## Cost and tool choices

Reviewed 26 December 2026. Recheck [Google Cloud pricing](https://cloud.google.com/products/observability/pricing) before rollout. The dashboard reads built-in metrics and existing logs. The infrastructure dashboard adds no probes, alert policies, custom metrics or exported spans. Opted-in visits send up to six events per document while sharing remains enabled. Logging includes 50 GiB per project per month and uptime checks include one million executions per project per month. Review actual ingestion and retention, including audit logs. Budget emails do not cap charges. Revisit existing alerts before September 2027. Google lists charges starting no sooner than 1 September 2027 at $0.35 per metric reference per month plus query volume.

| Option | Decision |
| --- | --- |
| [Sentry Developer](https://sentry.io/pricing/) · one user, 5,000 errors per month | Recurring browser-only failures that synthetic checks cannot reproduce. First verify [scrubbing](https://docs.sentry.io/platforms/javascript/data-management/sensitive-data/) of URLs, breadcrumbs and exception text with synthetic account and quiz flows. Keep replay off. |
| [PostHog Free](https://posthog.com/pricing) · one million analytics events per month | Use manual events for consented visits and a quiz funnel. Stay on Free without a card to stop at the monthly allowance. |
| [OpenTelemetry](https://opentelemetry.io/docs/security/handling-sensitive-data/) | Add sampled spans when a measured delay crosses services and request timing cannot locate it. Review attributes and export costs first. The current single service needs no collector. |
