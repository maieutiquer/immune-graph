mock_provider "google" {
  mock_data "google_project" { defaults = { number = "123456789012" } }
}

variables {
  region               = "us-central1"
  project_id           = "atlas-example"
  github_repository    = "example/immune-routes"
  github_owner_id      = "1001"
  github_repository_id = "2002"
  first_deploy         = false
}

run "prepare_login" {
  command = plan
  assert {
    condition     = length(google_cloud_run_v2_job.migration) == 0 && length(google_service_account_iam_member.act_as_migration) == 0 && !contains(keys(google_secret_manager_secret.app), "migration")
    error_message = "Keep the login separate from the runtime and wait for an explicit secret version."
  }
}

run "migration_job" {
  command = plan
  variables {
    migration_job = {
      initial_digest = "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
      secret_version = "2"
    }
  }
  override_resource {
    target          = google_service_account.deploy[0]
    override_during = plan
    values          = { name = "projects/atlas-example/serviceAccounts/deploy@atlas-example.iam.gserviceaccount.com", email = "deploy@atlas-example.iam.gserviceaccount.com" }
  }
  override_resource {
    target          = google_service_account.migration
    override_during = plan
    values          = { name = "projects/atlas-example/serviceAccounts/migrate@atlas-example.iam.gserviceaccount.com", email = "migrate@atlas-example.iam.gserviceaccount.com" }
  }
  assert {
    condition = (
      strcontains(local.incident_filters.configuration, "/jobs/immune-routes-migrate") &&
      can(regex(local.job_method, "google.cloud.run.v2.Jobs.RunJob")) &&
      can(regex(local.job_method, "google.cloud.run.v1.Jobs.ReplaceJob")) &&
      google_cloud_run_v2_job.migration[0].template[0].task_count == 1 &&
      google_cloud_run_v2_job.migration[0].template[0].template[0].max_retries == 0 &&
      google_cloud_run_v2_job.migration[0].template[0].template[0].service_account == "migrate@atlas-example.iam.gserviceaccount.com" &&
      google_secret_manager_secret_iam_member.migration.member == "serviceAccount:migrate@atlas-example.iam.gserviceaccount.com" &&
      google_cloud_run_v2_job.migration[0].template[0].template[0].volumes[0].secret[0].items[0].version == "2" &&
      join(" ", google_cloud_run_v2_job.migration[0].template[0].template[0].containers[0].args) == "./scripts/migrate.ts release production" &&
      toset(google_project_iam_custom_role.migration[0].permissions) == toset(["run.jobs.get", "run.jobs.update", "run.jobs.run"])
    )
    error_message = "Use one migration task, dedicated credentials and job-scoped release permissions."
  }
}

run "no_floating_login" {
  command = plan
  variables {
    migration_job = {
      initial_digest = "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
      secret_version = "latest"
    }
  }
  expect_failures = [var.migration_job]
}
