# Create metadata only. An operator adds secret versions outside Terraform.
resource "google_secret_manager_secret" "app" {
  for_each = {
    database     = "immune-routes-database-url"
    auth         = "immune-routes-auth-secret"
    google_oauth = "immune-routes-google-oauth"
  }
  depends_on = [google_project_service.api["secretmanager.googleapis.com"]]
  secret_id  = each.value
  replication {
    auto {}
  }
  lifecycle {
    prevent_destroy = true
  }
}

resource "google_secret_manager_secret_iam_member" "runtime" {
  for_each  = google_secret_manager_secret.app
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.runtime.email}"
}

output "database_secret_id" {
  value = google_secret_manager_secret.app["database"].secret_id
}

output "auth_secret_id" {
  value = google_secret_manager_secret.app["auth"].secret_id
}

output "google_oauth_secret_id" {
  value = google_secret_manager_secret.app["google_oauth"].secret_id
}
