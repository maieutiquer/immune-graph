resource "google_storage_bucket" "state" {
  depends_on                  = [google_project_service.api]
  name                        = "immune-routes-tfstate-${data.google_project.target.number}"
  location                    = var.region
  public_access_prevention    = "enforced"
  uniform_bucket_level_access = true
  force_destroy               = false

  versioning {
    enabled = true
  }
  lifecycle_rule {
    action {
      type = "Delete"
    }
    condition {
      days_since_noncurrent_time = 30
      with_state                 = "ARCHIVED"
    }
  }

  lifecycle {
    prevent_destroy = true
  }
}

# Dedicated bucket holds only this environment's state and locks. No bucket policy rights.
resource "google_storage_bucket_iam_member" "state" {
  count  = var.github_enabled ? 1 : 0
  bucket = google_storage_bucket.state.name
  role   = "roles/storage.objectAdmin"
  member = local.deployer
}

resource "google_artifact_registry_repository" "images" {
  depends_on             = [google_project_service.api]
  location               = var.region
  repository_id          = local.name
  format                 = "DOCKER"
  cleanup_policy_dry_run = false

  cleanup_policies {
    id     = "expire-old"
    action = "DELETE"
    condition {
      tag_state  = "ANY"
      older_than = "604800s"
    }
  }
  cleanup_policies {
    id     = "keep-recent"
    action = "KEEP"
    most_recent_versions {
      keep_count = 3
    }
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "google_artifact_registry_repository_iam_member" "push" {
  count      = var.github_enabled ? 1 : 0
  location   = google_artifact_registry_repository.images.location
  repository = google_artifact_registry_repository.images.repository_id
  role       = "roles/artifactregistry.writer"
  member     = local.deployer
}

output "state_bucket" {
  value = google_storage_bucket.state.name
}
