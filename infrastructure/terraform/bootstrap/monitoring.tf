# Read built-in metrics and existing logs without creating billable custom metrics.
locals {
  revision_filter = join(" AND ", [
    "resource.type = \"cloud_run_revision\"",
    "resource.labels.project_id = \"${var.project_id}\"",
    "resource.labels.service_name = \"${local.name}\"",
    "resource.labels.location = \"${var.region}\"",
  ])
  # Cloud Run logs absolute URLs. Morgan writes METHOD followed by the request target.
  oauth_query = "(https?://[^/?[:space:]]+)?/api/auth/callback/google/?[?]"
}

# Drop entire callback access entries with query strings from the _Default sink.
# Keep structured events, stderr and requests without query data.
resource "google_logging_project_exclusion" "oauth_callback" {
  depends_on  = [google_project_service.api["logging.googleapis.com"]]
  project     = var.project_id
  name        = "immune-routes-oauth-callback"
  description = "Exclude Google OAuth callback access logs containing authorization codes or state."
  disabled    = false
  filter = trimspace(<<-FILTER
    ${local.revision_filter} AND (
      (log_id("run.googleapis.com/requests") AND httpRequest.requestUrl =~ "^${local.oauth_query}")
      OR (log_id("run.googleapis.com/stdout") AND textPayload =~ "^[A-Z]+ ${local.oauth_query}")
    )
  FILTER
  )
}

resource "google_monitoring_dashboard" "service" {
  depends_on = [google_project_service.api]
  dashboard_json = jsonencode({
    displayName = "Immune Routes ${var.environment} (${var.region})"
    gridLayout = {
      columns = "2"
      widgets = concat([
        {
          title = "Requests per second by response class"
          xyChart = {
            dataSets = [{
              plotType = "LINE"
              timeSeriesQuery = {
                timeSeriesFilter = {
                  filter = "metric.type = \"run.googleapis.com/request_count\" AND ${local.revision_filter}"
                  aggregation = {
                    alignmentPeriod    = "60s"
                    perSeriesAligner   = "ALIGN_RATE"
                    crossSeriesReducer = "REDUCE_SUM"
                    groupByFields      = ["metric.label.response_code_class"]
                  }
                }
              }
            }]
          }
        },
        {
          title = "p95 request latency by response class excluding startup (ms)"
          xyChart = {
            dataSets = [{
              plotType = "LINE"
              timeSeriesQuery = {
                timeSeriesFilter = {
                  filter = "metric.type = \"run.googleapis.com/request_latencies\" AND ${local.revision_filter}"
                  aggregation = {
                    alignmentPeriod    = "60s"
                    perSeriesAligner   = "ALIGN_SUM"
                    crossSeriesReducer = "REDUCE_PERCENTILE_95"
                    groupByFields      = ["metric.label.response_code_class"]
                  }
                }
              }
            }]
          }
        },
        {
          title = "HTTP 5xx responses by revision"
          xyChart = {
            dataSets = [{
              plotType = "STACKED_BAR"
              timeSeriesQuery = {
                timeSeriesFilter = {
                  filter = "metric.type = \"run.googleapis.com/request_count\" AND metric.labels.response_code_class = \"5xx\" AND ${local.revision_filter}"
                  aggregation = {
                    alignmentPeriod    = "60s"
                    perSeriesAligner   = "ALIGN_SUM"
                    crossSeriesReducer = "REDUCE_SUM"
                    groupByFields      = ["resource.label.revision_name"]
                  }
                }
              }
            }]
          }
        },
        {
          title = "Active and idle instances"
          xyChart = {
            dataSets = [{
              plotType = "STACKED_AREA"
              timeSeriesQuery = {
                timeSeriesFilter = {
                  filter = "metric.type = \"run.googleapis.com/container/instance_count\" AND ${local.revision_filter}"
                  aggregation = {
                    alignmentPeriod    = "60s"
                    perSeriesAligner   = "ALIGN_MAX"
                    crossSeriesReducer = "REDUCE_SUM"
                    groupByFields      = ["metric.label.state"]
                  }
                }
              }
            }]
          }
        },
        ], [for chart in [
          {
            title  = "p95 memory utilization by revision"
            filter = "metric.type = \"run.googleapis.com/container/memory/utilizations\""
          },
          {
            title  = "p95 peak concurrent requests per active instance by revision"
            filter = "metric.type = \"run.googleapis.com/container/max_request_concurrencies\" AND metric.labels.state = \"active\""
          },
          ] : {
          title = chart.title
          xyChart = {
            dataSets = [{
              plotType = "LINE"
              timeSeriesQuery = {
                timeSeriesFilter = {
                  filter = "${chart.filter} AND ${local.revision_filter}"
                  aggregation = {
                    alignmentPeriod    = "60s"
                    perSeriesAligner   = "ALIGN_SUM"
                    crossSeriesReducer = "REDUCE_PERCENTILE_95"
                    groupByFields      = ["resource.label.revision_name"]
                  }
                }
              }
            }]
          }
        }], [
        # Restrict panels to sanitized application events, excluding request URLs and IPs.
        {
          title = "Application failures"
          logsPanel = {
            filter        = "${local.revision_filter} AND jsonPayload.event = (\"atlas_error\" OR \"auth_service_error\" OR \"email_delivery_error\" OR \"readiness_error\")"
            resourceNames = ["projects/${var.project_id}"]
          }
        },
        {
          title = "Authentication limits and mail capacity"
          logsPanel = {
            filter        = "${local.revision_filter} AND jsonPayload.event = (\"auth_rate_limited\" OR \"auth_budget_exhausted\" OR \"auth_mail_reserve\" OR \"auth_mail_exhausted\")"
            resourceNames = ["projects/${var.project_id}"]
          }
        },
        {
          title = "Slow responses (rate-limited examples)"
          logsPanel = {
            filter        = "${local.revision_filter} AND jsonPayload.event = \"slow_response\""
            resourceNames = ["projects/${var.project_id}"]
          }
        },
        {
          title = "Idle database disconnects"
          logsPanel = {
            filter        = "${local.revision_filter} AND jsonPayload.event = \"idle_database_disconnect\""
            resourceNames = ["projects/${var.project_id}"]
          }
        },
      ])
    }
  })
}

# Error Reporting sends notifications for new and reopened error groups. The
# operator selects this channel in Error Reporting after the initial apply.
variable "error_email" {
  description = "Optional operator address, set only in the ignored environment tfvars."
  type        = string
  default     = null
  sensitive   = true
}

resource "google_monitoring_notification_channel" "errors" {
  count        = nonsensitive(var.error_email != null) ? 1 : 0
  depends_on   = [google_project_service.api]
  project      = var.project_id
  display_name = "Immune Routes ${var.environment} errors"
  type         = "email"
  labels       = { email_address = var.error_email }
  force_delete = false
}
