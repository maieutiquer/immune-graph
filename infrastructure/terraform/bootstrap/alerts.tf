# A mapped hostname and a private notification destination are both needed.
# Never use the database-backed readiness check for frequent external probes.
locals {
  monitor_public_host = var.enable_domain_mapping && nonsensitive(var.error_email != null)
}

resource "google_monitoring_uptime_check_config" "public" {
  count        = local.monitor_public_host ? 1 : 0
  depends_on   = [google_project_service.api]
  project      = var.project_id
  display_name = "Immune Routes ${var.environment} public health"
  period       = "300s"
  timeout      = "15s"

  monitored_resource {
    type   = "uptime_url"
    labels = { project_id = var.project_id, host = local.public_host }
  }
  http_check {
    path         = "/health"
    port         = 443
    use_ssl      = true
    validate_ssl = true
    accepted_response_status_codes {
      status_value = 200
    }
  }
  content_matchers {
    matcher = "MATCHES_JSON_PATH"
    content = jsonencode("ok")
    json_path_matcher {
      json_path    = "$.status"
      json_matcher = "EXACT_MATCH"
    }
  }
}

resource "google_monitoring_alert_policy" "availability" {
  count                 = local.monitor_public_host ? 1 : 0
  project               = var.project_id
  display_name          = "Immune Routes ${var.environment} unreachable"
  notification_channels = google_monitoring_notification_channel.errors[*].name
  combiner              = "OR"
  conditions {
    display_name = "At least two failing check locations"
    condition_threshold {
      filter          = "resource.type = \"uptime_url\" AND metric.type = \"monitoring.googleapis.com/uptime_check/check_passed\" AND metric.label.check_id = \"${google_monitoring_uptime_check_config.public[0].uptime_check_id}\""
      comparison      = "COMPARISON_GT"
      threshold_value = 1
      duration        = "60s"
      aggregations {
        alignment_period     = "600s"
        per_series_aligner   = "ALIGN_NEXT_OLDER"
        cross_series_reducer = "REDUCE_COUNT_FALSE"
      }
    }
  }
}

resource "google_monitoring_alert_policy" "service" {
  count                 = local.monitor_public_host ? 1 : 0
  project               = var.project_id
  display_name          = "Immune Routes ${var.environment} degraded"
  notification_channels = google_monitoring_notification_channel.errors[*].name
  combiner              = "OR"

  # A quiet service can stop emitting 5xx samples after a burst.
  alert_strategy {
    auto_close = "1800s"
  }

  conditions {
    display_name = "At least five server errors in five minutes"
    condition_threshold {
      filter          = "metric.type = \"run.googleapis.com/request_count\" AND metric.labels.response_code_class = \"5xx\" AND ${local.revision_filter}"
      comparison      = "COMPARISON_GT"
      threshold_value = 4
      duration        = "0s"
      aggregations {
        alignment_period     = "300s"
        per_series_aligner   = "ALIGN_SUM"
        cross_series_reducer = "REDUCE_SUM"
      }
    }
  }
  conditions {
    display_name = "Sustained p95 request latency above three seconds"
    condition_threshold {
      filter          = "metric.type = \"run.googleapis.com/request_latencies\" AND ${local.revision_filter}"
      comparison      = "COMPARISON_GT"
      threshold_value = 3000
      duration        = "600s"
      aggregations {
        alignment_period     = "300s"
        per_series_aligner   = "ALIGN_SUM"
        cross_series_reducer = "REDUCE_PERCENTILE_95"
      }
    }
  }
}
