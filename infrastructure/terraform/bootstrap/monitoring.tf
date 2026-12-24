# Only built-in Cloud Run metrics. The deployer needs no dashboard permissions.
locals {
  revision_filter = join(" AND ", [
    "resource.type = \"cloud_run_revision\"",
    "resource.labels.project_id = \"${var.project_id}\"",
    "resource.labels.service_name = \"${local.name}\"",
    "resource.labels.location = \"${var.region}\"",
  ])
}

resource "google_monitoring_dashboard" "service" {
  depends_on = [google_project_service.api]
  dashboard_json = jsonencode({
    displayName = "Immune Graph (${var.region})"
    gridLayout = {
      columns = "2"
      widgets = [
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
          title = "95th percentile request latency (ms)"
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
                  }
                }
              }
            }]
          }
        },
      ]
    }
  })
}
