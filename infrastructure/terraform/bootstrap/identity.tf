resource "google_service_account" "runtime" {
  depends_on   = [google_project_service.api]
  account_id   = "immune-routes-runtime"
  display_name = "Immune Routes runtime"
}

resource "google_service_account" "deploy" {
  count        = var.github_enabled ? 1 : 0
  depends_on   = [google_project_service.api]
  account_id   = "immune-routes-deploy"
  display_name = "Immune Routes deployment"
}

locals {
  deployer = var.github_enabled ? "serviceAccount:${google_service_account.deploy[0].email}" : null
}

resource "google_service_account_iam_member" "act_as_runtime" {
  count              = var.github_enabled ? 1 : 0
  service_account_id = google_service_account.runtime.name
  role               = "roles/iam.serviceAccountUser"
  member             = local.deployer
}

resource "google_iam_workload_identity_pool" "github" {
  count                     = var.github_enabled ? 1 : 0
  depends_on                = [google_project_service.api]
  workload_identity_pool_id = "immune-routes-github"
  display_name              = "Immune Routes GitHub"
}

resource "google_iam_workload_identity_pool_provider" "github" {
  count                              = var.github_enabled ? 1 : 0
  workload_identity_pool_id          = google_iam_workload_identity_pool.github[0].workload_identity_pool_id
  workload_identity_pool_provider_id = var.environment
  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
  attribute_mapping = {
    "google.subject"          = "assertion.repository_id + ':' + assertion.run_id + ':' + assertion.run_attempt"
    "attribute.repository_id" = "assertion.repository_id"
  }
  attribute_condition = join(" && ", [
    "assertion.repository_id == '${var.github_repository_id}'",
    "assertion.repository_owner_id == '${var.github_owner_id}'",
    "assertion.ref == 'refs/heads/main'",
    "assertion.event_name == 'workflow_dispatch'",
    "assertion.workflow_ref == '${var.github_repository}/.github/workflows/deploy.yml@refs/heads/main'",
    "assertion.job_workflow_ref == '${var.github_repository}/.github/workflows/release.yml@refs/heads/main'",
    "assertion.environment == '${var.environment}'",
  ])
}

resource "google_service_account_iam_member" "github" {
  count              = var.github_enabled ? 1 : 0
  depends_on         = [google_iam_workload_identity_pool_provider.github]
  service_account_id = google_service_account.deploy[0].name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github[0].name}/attribute.repository_id/${var.github_repository_id}"
}

# Read the project number and poll deployment operations. No general developer role.
resource "google_project_iam_custom_role" "release" {
  count      = var.github_enabled ? 1 : 0
  depends_on = [google_project_service.api]
  role_id    = "immuneRoutesRelease"
  title      = "Immune Routes release"
  permissions = [
    "resourcemanager.projects.get",
    "run.operations.get",
    "serviceusage.services.use",
  ]
}

resource "google_project_iam_member" "release" {
  count   = var.github_enabled ? 1 : 0
  project = var.project_id
  role    = google_project_iam_custom_role.release[0].name
  member  = local.deployer
}

# Cloud Run requires setIamPolicy to disable the invoker check at creation.
# The binding is removed by the administrator after the initial release.
resource "google_project_iam_custom_role" "initial" {
  count       = var.github_enabled ? 1 : 0
  depends_on  = [google_project_service.api]
  role_id     = "immuneRoutesInitialRelease"
  title       = "Immune Routes first deployment"
  permissions = ["run.services.create", "run.services.setIamPolicy", "run.services.get", "run.services.update"]
}

resource "google_project_iam_member" "initial" {
  count   = var.github_enabled && var.first_deploy ? 1 : 0
  project = var.project_id
  role    = google_project_iam_custom_role.initial[0].name
  member  = local.deployer
}

# After creation, only this specific service can be read or changed.
resource "google_project_iam_custom_role" "update" {
  count       = var.github_enabled ? 1 : 0
  depends_on  = [google_project_service.api]
  role_id     = "immuneRoutesUpdate"
  title       = "Immune Routes update"
  permissions = ["run.services.get", "run.services.update"]
}

resource "google_cloud_run_v2_service_iam_member" "update" {
  count    = var.github_enabled && !var.first_deploy ? 1 : 0
  name     = local.name
  location = var.region
  role     = google_project_iam_custom_role.update[0].name
  member   = local.deployer
}

output "workload_identity_provider" {
  value = one(google_iam_workload_identity_pool_provider.github[*].name)
}

output "deploy_service_account" {
  value = one(google_service_account.deploy[*].email)
}

# Remove only the automatic project Editor grant. Keep the identity itself
# and any unrelated memberships intact, including other Editor principals.
resource "google_project_iam_member_remove" "default_compute_editor" {
  depends_on = [google_project_service.api]
  project    = var.project_id
  role       = "roles/editor"
  member     = "serviceAccount:${data.google_project.target.number}-compute@developer.gserviceaccount.com"
}
