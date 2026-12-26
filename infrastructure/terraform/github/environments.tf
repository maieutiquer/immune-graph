variable "projects" {
  description = "Public deployment identifiers and pinned numeric versions only. Never supply secret values."
  type = map(object({
    project_id                  = string
    project_number              = string
    region                      = string
    auth_secret_version         = number
    database_secret_version     = number
    migration_secret_version    = number
    google_oauth_secret_version = number
  }))
  nullable = false
  validation {
    condition = (
      keys(var.projects) == tolist(["production", "staging"]) &&
      length(distinct([for p in var.projects : p.project_number])) == 2 &&
      alltrue([for env, p in var.projects :
        length(p.project_id) <= 30 && can(regex("^immune-routes-${env}-[a-z0-9]+$", p.project_id)) &&
        can(regex("^[1-9][0-9]+$", p.project_number)) &&
        can(regex("^[a-z]+-[a-z]+[0-9]+$", p.region)) &&
        alltrue([for version in [p.auth_secret_version, p.database_secret_version, p.migration_secret_version, p.google_oauth_secret_version] :
          can(regex("^[1-9][0-9]*$", tostring(version)))
        ])
      ])
    )
    error_message = "Use distinct immune-routes project IDs of at most 30 characters and positive numeric Secret Manager versions."
  }
}

locals {
  branch_policy_ids = {
    staging    = 72484254
    production = 72484256
  }
  release_variables = merge([for env, p in var.projects : {
    for name, value in {
      GCP_PROJECT_ID                  = p.project_id
      GCP_REGION                      = p.region
      GCP_PUBLIC_HOST                 = env == "staging" ? "staging.immuneroutes.org" : "www.immuneroutes.org"
      GCP_STATE_BUCKET                = "immune-routes-tfstate-${p.project_number}"
      GCP_DEPLOY_SERVICE_ACCOUNT      = "immune-routes-deploy@${p.project_id}.iam.gserviceaccount.com"
      GCP_WORKLOAD_IDENTITY_PROVIDER  = "projects/${p.project_number}/locations/global/workloadIdentityPools/immune-routes-github/providers/${env}"
      GCP_AUTH_SECRET_VERSION         = tostring(p.auth_secret_version)
      GCP_MIGRATION_SECRET_VERSION    = tostring(p.migration_secret_version)
      GCP_DATABASE_SECRET_VERSION     = tostring(p.database_secret_version)
      GCP_GOOGLE_OAUTH_SECRET_VERSION = tostring(p.google_oauth_secret_version)
    } : "${env}:${name}" => { environment = env, name = name, value = value }
  }]...)
}

resource "github_repository_environment" "deploy" {
  for_each            = local.branch_policy_ids
  environment         = each.key
  repository          = github_repository.app.name
  can_admins_bypass   = each.key != "production"
  prevent_self_review = false

  dynamic "reviewers" {
    for_each = each.key == "production" ? [local.owner_id] : []
    content {
      users = [reviewers.value]
    }
  }
  deployment_branch_policy {
    protected_branches     = false
    custom_branch_policies = true
  }
  lifecycle {
    prevent_destroy = true
  }
}

resource "github_repository_environment_deployment_policy" "main" {
  for_each       = local.branch_policy_ids
  repository     = github_repository.app.name
  environment    = github_repository_environment.deploy[each.key].environment
  branch_pattern = "main"
  lifecycle {
    prevent_destroy = true
  }
}

resource "github_actions_environment_variable" "release" {
  for_each      = local.release_variables
  repository    = github_repository.app.name
  environment   = github_repository_environment.deploy[each.value.environment].environment
  variable_name = each.value.name
  value         = each.value.value
  lifecycle {
    prevent_destroy = true
  }
}
