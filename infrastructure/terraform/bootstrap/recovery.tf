# Opt in to storage and credentials first. Only schedule after the operator has
# staged a reviewed image and a reader version outside Terraform and GitHub.
variable "enable_recovery" {
  type     = bool
  default  = false
  nullable = false
  validation {
    condition     = !var.enable_recovery || (var.region == "us-central1" && var.error_email != null)
    error_message = "Review storage and compute prices before changing region. Set an alert destination."
  }
}

variable "recovery_job" {
  type = object({
    digest         = string
    recipient      = string
    reader_version = string
  })
  default = null
  validation {
    condition = var.recovery_job == null ? true : (
      var.enable_recovery &&
      can(regex("^sha256:[a-f0-9]{64}$", var.recovery_job.digest)) &&
      can(regex("^age1[a-z0-9]+$", var.recovery_job.recipient)) &&
      can(regex("^[1-9][0-9]*$", var.recovery_job.reader_version))
    )
    error_message = "Enable recovery and specify an exact image digest, public age recipient and numeric secret version."
  }
}

locals {
  recovery_name = "immune-routes-recovery"
  recovery_runs = var.recovery_job == null ? 0 : 1
}

resource "google_project_service" "scheduler" {
  count              = var.enable_recovery ? 1 : 0
  service            = "cloudscheduler.googleapis.com"
  disable_on_destroy = false
}

resource "google_storage_bucket" "recovery" {
  count                       = var.enable_recovery ? 1 : 0
  depends_on                  = [google_project_service.api]
  name                        = "${local.recovery_name}-${data.google_project.target.number}"
  location                    = var.region
  public_access_prevention    = "enforced"
  uniform_bucket_level_access = true
  force_destroy               = false

  retention_policy {
    retention_period = 604800
  }
  lifecycle_rule {
    action { type = "Delete" }
    condition { age = 14 }
  }
  # Separate iCloud copies and a seven-day retention floor. Don't pay for
  # another seven days of soft-deleted copies on top of the 14-day rotation.
  soft_delete_policy {
    retention_duration_seconds = 0
  }
  lifecycle { prevent_destroy = true }
}

resource "google_secret_manager_secret" "reader" {
  count      = var.enable_recovery ? 1 : 0
  depends_on = [google_project_service.api]
  secret_id  = "${local.recovery_name}-reader"
  replication {
    auto {}
  }
  lifecycle { prevent_destroy = true }
}

# The application deployer cannot publish or replace this image.
resource "google_artifact_registry_repository" "recovery" {
  count         = var.enable_recovery ? 1 : 0
  depends_on    = [google_project_service.api]
  location      = var.region
  repository_id = local.recovery_name
  format        = "DOCKER"
  lifecycle { prevent_destroy = true }
}

resource "google_service_account" "export" {
  count      = var.enable_recovery ? 1 : 0
  depends_on = [google_project_service.api]
  account_id = local.recovery_name
}

resource "google_service_account" "schedule" {
  count      = var.enable_recovery ? 1 : 0
  depends_on = [google_project_service.api]
  account_id = "${local.recovery_name}-cron"
}

resource "google_storage_bucket_iam_member" "create_archive" {
  count  = var.enable_recovery ? 1 : 0
  bucket = google_storage_bucket.recovery[0].name
  role   = "roles/storage.objectCreator"
  member = "serviceAccount:${google_service_account.export[0].email}"
}

resource "google_secret_manager_secret_iam_member" "read_login" {
  count     = var.enable_recovery ? 1 : 0
  secret_id = google_secret_manager_secret.reader[0].id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.export[0].email}"
}

resource "google_cloud_run_v2_job" "export" {
  count      = local.recovery_runs
  depends_on = [google_secret_manager_secret_iam_member.read_login, google_storage_bucket_iam_member.create_archive]
  name       = local.recovery_name
  location   = var.region

  template {
    task_count = 1
    template {
      service_account = google_service_account.export[0].email
      timeout         = "300s"
      max_retries     = 0
      containers {
        image = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.recovery[0].repository_id}/export@${var.recovery_job.digest}"
        resources {
          limits = { cpu = "1", memory = "512Mi" }
        }
        env {
          name  = "TARGET"
          value = var.environment
        }
        env {
          name  = "BUCKET"
          value = google_storage_bucket.recovery[0].name
        }
        env {
          name  = "RECIPIENT"
          value = var.recovery_job.recipient
        }
        volume_mounts {
          name       = "reader"
          mount_path = "/reader"
        }
      }
      volumes {
        name = "reader"
        secret {
          secret = google_secret_manager_secret.reader[0].secret_id
          items {
            version = var.recovery_job.reader_version
            path    = "login"
          }
        }
      }
    }
  }
}

resource "google_cloud_run_v2_job_iam_member" "invoke" {
  count    = local.recovery_runs
  location = var.region
  name     = google_cloud_run_v2_job.export[0].name
  member   = "serviceAccount:${google_service_account.schedule[0].email}"
  role     = "roles/run.invoker"
}

resource "google_cloud_scheduler_job" "export" {
  count      = local.recovery_runs
  depends_on = [google_project_service.scheduler, google_cloud_run_v2_job_iam_member.invoke, google_logging_metric.upload]
  region     = var.region
  name       = local.recovery_name
  schedule   = "17 6 * * *"
  time_zone  = "Etc/UTC"
  http_target {
    http_method = "POST"
    uri         = "https://run.googleapis.com/v2/projects/${var.project_id}/locations/${var.region}/jobs/${google_cloud_run_v2_job.export[0].name}:run"
    oauth_token { service_account_email = google_service_account.schedule[0].email }
  }
}

locals {
  recovery_log = "resource.type=\"cloud_run_job\" AND resource.labels.job_name=\"${local.recovery_name}\" AND resource.labels.location=\"${var.region}\""
}

resource "google_logging_metric" "upload" {
  count      = local.recovery_runs
  depends_on = [google_project_service.api]
  name       = "recovery_upload"
  filter     = "${local.recovery_log} AND log_id(\"run.googleapis.com/stdout\") AND textPayload=\"Encrypted daily archive uploaded\""
}

# Log-based metrics allow a maximum 25-hour lookback. Require a full day
# without samples followed by two hours of continuous absence.
# Sparse counters can include a zero adjacent to a success. Allow the extra
# minute and five-minute evaluation interval in the notification runbook.
resource "google_monitoring_alert_policy" "missing_archive" {
  count                 = local.recovery_runs
  display_name          = "Immune Routes ${var.environment} missing daily archive"
  notification_channels = google_monitoring_notification_channel.errors[*].name
  combiner              = "OR"
  conditions {
    display_name = "No completed archive upload for 26 hours"
    condition_prometheus_query_language {
      query               = "absent_over_time({__name__=\"logging.googleapis.com/user/${google_logging_metric.upload[0].name}\",monitored_resource=\"cloud_run_job\",project_id=\"${var.project_id}\",job_name=\"${local.recovery_name}\"}[24h])"
      evaluation_interval = "300s"
      duration            = "7200s"
    }
  }
}

resource "google_monitoring_alert_policy" "archive_capacity" {
  count                 = local.recovery_runs
  display_name          = "Immune Routes ${var.environment} archive capacity"
  notification_channels = google_monitoring_notification_channel.errors[*].name
  combiner              = "OR"
  conditions {
    display_name = "Account tables reached the export warning threshold"
    condition_matched_log {
      filter = "${local.recovery_log} AND log_id(\"run.googleapis.com/stderr\") AND textPayload:\"Account tables\""
    }
  }
  alert_strategy {
    notification_rate_limit { period = "86400s" }
  }
}
