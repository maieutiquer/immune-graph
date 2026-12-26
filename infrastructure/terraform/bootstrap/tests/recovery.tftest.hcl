mock_provider "google" {
  mock_data "google_project" {
    defaults = { number = "123456789012" }
  }
}

variables {
  project_id     = "atlas-example"
  github_enabled = false
  first_deploy   = false
  environment    = "staging"
  region         = "us-central1"
}

run "no_implicit_backup" {
  command = plan
  assert {
    condition     = length(google_storage_bucket.recovery) + length(google_cloud_scheduler_job.export) + length(google_secret_manager_secret.reader) == 0
    error_message = "Keep recovery opt-in until the operator verifies capacity and stages the reader."
  }
}

run "requires_alert_delivery" {
  command = plan
  variables { enable_recovery = true }
  expect_failures = [var.enable_recovery]
}

run "prepare_recovery" {
  command = plan
  variables {
    enable_recovery = true
    error_email     = "operator@example.org"
  }
  assert {
    condition = (
      length(google_cloud_run_v2_job.export) + length(google_cloud_scheduler_job.export) == 0 &&
      google_storage_bucket.recovery[0].public_access_prevention == "enforced" &&
      google_storage_bucket.recovery[0].uniform_bucket_level_access &&
      google_storage_bucket.recovery[0].retention_policy[0].retention_period == "604800" &&
      one(google_storage_bucket.recovery[0].lifecycle_rule[0].condition).age == 14 &&
      one(google_storage_bucket.recovery[0].lifecycle_rule[0].action).type == "Delete" &&
      google_storage_bucket.recovery[0].soft_delete_policy[0].retention_duration_seconds == 0
    )
    error_message = "Prepare private storage with seven-day retention and deletion at 14 days before scheduling."
  }
}

run "scheduled_export" {
  command = plan
  variables {
    enable_recovery = true
    error_email     = "operator@example.org"
    recovery_job = {
      recipient      = "age1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
      digest         = "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
      reader_version = "7"
    }
  }
  override_resource {
    target          = google_service_account.export[0]
    override_during = plan
    values          = { email = "backup@atlas-example.iam.gserviceaccount.com" }
  }
  override_resource {
    target          = google_service_account.schedule[0]
    override_during = plan
    values          = { email = "schedule@atlas-example.iam.gserviceaccount.com" }
  }
  assert {
    condition = (
      google_storage_bucket_iam_member.create_archive[0].member == "serviceAccount:backup@atlas-example.iam.gserviceaccount.com" &&
      google_storage_bucket_iam_member.create_archive[0].role == "roles/storage.objectCreator" &&
      google_secret_manager_secret_iam_member.read_login[0].member == google_storage_bucket_iam_member.create_archive[0].member &&
      google_secret_manager_secret_iam_member.read_login[0].role == "roles/secretmanager.secretAccessor" &&
      google_cloud_run_v2_job_iam_member.invoke[0].member == "serviceAccount:schedule@atlas-example.iam.gserviceaccount.com" &&
      google_cloud_run_v2_job_iam_member.invoke[0].role == "roles/run.invoker" &&
      google_cloud_scheduler_job.export[0].http_target[0].oauth_token[0].service_account_email == google_service_account.schedule[0].email &&
      google_cloud_scheduler_job.export[0].schedule == "17 6 * * *"
    )
    error_message = "Only the job may create objects and read the reader. A separate identity invokes it daily."
  }
  assert {
    condition = (
      google_cloud_run_v2_job.export[0].template[0].template[0].service_account == google_service_account.export[0].email &&
      google_cloud_run_v2_job.export[0].template[0].template[0].max_retries == 0 &&
      google_cloud_run_v2_job.export[0].template[0].template[0].volumes[0].secret[0].items[0].version == "7" &&
      endswith(google_cloud_run_v2_job.export[0].template[0].template[0].containers[0].image, "/immune-routes-recovery/export@${var.recovery_job.digest}") &&
      strcontains(google_monitoring_alert_policy.missing_archive[0].conditions[0].condition_prometheus_query_language[0].query, "[24h]") &&
      google_monitoring_alert_policy.missing_archive[0].conditions[0].condition_prometheus_query_language[0].duration == "7200s" &&
      google_monitoring_alert_policy.missing_archive[0].conditions[0].condition_prometheus_query_language[0].evaluation_interval == "300s" &&
      length(google_monitoring_alert_policy.missing_archive[0].notification_channels) == 1 &&
      length(google_monitoring_alert_policy.archive_capacity[0].notification_channels) == 1
    )
    error_message = "Pin the reader and image, cap retries and route missing-upload and capacity alerts."
  }
}

run "reject_mutable_job_inputs" {
  command = plan
  variables {
    enable_recovery = true
    error_email     = "operator@example.org"
    recovery_job = {
      recipient      = "invalid"
      digest         = "latest"
      reader_version = "latest"
    }
  }
  expect_failures = [var.recovery_job]
}
