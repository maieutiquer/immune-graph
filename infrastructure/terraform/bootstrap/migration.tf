# Add the direct login outside Terraform. The release only replaces the image.
variable "migration_job" {
  type = object({
    initial_digest = string
    secret_version = string
  })
  default = null
  validation {
    condition = var.migration_job == null ? true : (
      var.github_enabled && can(regex("^sha256:[a-f0-9]{64}$", var.migration_job.initial_digest)) &&
      can(regex("^[1-9][0-9]*$", var.migration_job.secret_version))
    )
    error_message = "Use an existing project-local digest and a pinned migration secret version with GitHub releases."
  }
}

locals {
  migration_name = "immune-routes-migrate"
  migration_jobs = var.migration_job == null ? 0 : 1
}

resource "google_secret_manager_secret" "migration" {
  depends_on = [google_project_service.api["secretmanager.googleapis.com"]]
  secret_id  = "immune-routes-migration-url"
  replication {
    auto {}
  }
  lifecycle { prevent_destroy = true }
}

resource "google_service_account" "migration" {
  depends_on = [google_project_service.api]
  account_id = local.migration_name
}

resource "google_secret_manager_secret_iam_member" "migration" {
  secret_id = google_secret_manager_secret.migration.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.migration.email}"
}

resource "google_cloud_run_v2_job" "migration" {
  count      = local.migration_jobs
  depends_on = [google_secret_manager_secret_iam_member.migration]
  name       = local.migration_name
  location   = var.region

  template {
    task_count = 1
    template {
      service_account = google_service_account.migration.email
      timeout         = "180s"
      max_retries     = 0
      containers {
        image   = "${local.image_repository}@${var.migration_job.initial_digest}"
        command = ["/usr/bin/node"]
        args    = ["./scripts/migrate.ts", "release", var.environment]
        resources {
          limits = { cpu = "1", memory = "512Mi" }
        }
        volume_mounts {
          name       = "migration"
          mount_path = "/migration"
        }
      }
      volumes {
        name = "migration"
        secret {
          secret = google_secret_manager_secret.migration.secret_id
          items {
            version = var.migration_job.secret_version
            path    = "url"
          }
        }
      }
    }
  }

  lifecycle {
    prevent_destroy = true
    ignore_changes  = [template[0].template[0].containers[0].image]
  }
}

resource "google_project_iam_custom_role" "migration" {
  count       = local.migration_jobs
  role_id     = "immuneRoutesMigrate"
  title       = "Immune Routes migration job"
  permissions = ["run.jobs.get", "run.jobs.update", "run.jobs.run"]
}

resource "google_cloud_run_v2_job_iam_member" "migration" {
  count    = local.migration_jobs
  location = var.region
  name     = google_cloud_run_v2_job.migration[0].name
  member   = local.deployer
  role     = google_project_iam_custom_role.migration[0].name
}

resource "google_service_account_iam_member" "act_as_migration" {
  count              = local.migration_jobs
  service_account_id = google_service_account.migration.name
  role               = "roles/iam.serviceAccountUser"
  member             = local.deployer
}
