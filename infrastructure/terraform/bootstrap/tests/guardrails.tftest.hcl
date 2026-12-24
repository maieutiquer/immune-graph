mock_provider "google" {
  mock_data "google_project" {
    defaults = {
      number = "123456789012"
    }
  }
}

variables {
  project_id           = "atlas-example"
  github_repository    = "example/immune-graph"
  github_owner_id      = "1001"
  github_repository_id = "2002"
  first_deploy         = false
}

run "restricted_deployment" {
  command = plan
  override_resource {
    target          = google_service_account.runtime
    override_during = plan
    values = {
      name  = "projects/atlas-example/serviceAccounts/immune-graph-runtime@atlas-example.iam.gserviceaccount.com"
      email = "immune-graph-runtime@atlas-example.iam.gserviceaccount.com"
    }
  }
  override_resource {
    target          = google_secret_manager_secret.app["database"]
    override_during = plan
    values = {
      id = "projects/atlas-example/secrets/immune-graph-database-url"
    }
  }
  override_resource {
    target          = google_secret_manager_secret.app["auth"]
    override_during = plan
    values = {
      id = "projects/atlas-example/secrets/immune-graph-auth-secret"
    }
  }
  override_resource {
    target          = google_secret_manager_secret.app["google_oauth"]
    override_during = plan
    values = {
      id = "projects/atlas-example/secrets/immune-graph-google-oauth"
    }
  }
  assert {
    condition = alltrue([
      contains(keys(google_project_service.api), "secretmanager.googleapis.com"),
      output.database_secret_id == "immune-graph-database-url",
      output.auth_secret_id == "immune-graph-auth-secret",
      output.google_oauth_secret_id == "immune-graph-google-oauth",
      google_secret_manager_secret_iam_member.runtime["database"].secret_id == "projects/atlas-example/secrets/immune-graph-database-url",
      google_secret_manager_secret_iam_member.runtime["auth"].secret_id == "projects/atlas-example/secrets/immune-graph-auth-secret",
      google_secret_manager_secret_iam_member.runtime["google_oauth"].secret_id == "projects/atlas-example/secrets/immune-graph-google-oauth",
      alltrue([for grant in google_secret_manager_secret_iam_member.runtime :
        grant.role == "roles/secretmanager.secretAccessor" &&
        grant.member == "serviceAccount:immune-graph-runtime@atlas-example.iam.gserviceaccount.com"
      ]),
    ])
    error_message = "Grant the runtime identity access to its project's database and authentication secrets."
  }
  assert {
    condition     = google_iam_workload_identity_pool_provider.github[0].workload_identity_pool_provider_id == "production"
    error_message = "Existing deployments must keep their production identity."
  }
  assert {
    condition = google_iam_workload_identity_pool_provider.github[0].attribute_condition == join(" && ", [
      "assertion.repository_id == '2002'",
      "assertion.repository_owner_id == '1001'",
      "assertion.ref == 'refs/heads/main'",
      "assertion.event_name == 'workflow_dispatch'",
      "assertion.workflow_ref == 'example/immune-graph/.github/workflows/deploy.yml@refs/heads/main'",
      "assertion.environment == 'production'",
    ])
    error_message = "Federation must be restricted to the approved production workflow."
  }
  assert {
    condition = length(google_project_iam_member.initial) == 0 && toset(google_project_iam_custom_role.release[0].permissions) == toset([
      "resourcemanager.projects.get", "run.operations.get", "serviceusage.services.use",
    ])
    error_message = "Steady-state deployment may not create services or alter IAM."
  }
  assert {
    condition     = google_cloud_run_v2_service_iam_member.update[0].name == "immune-graph" && toset(google_project_iam_custom_role.update[0].permissions) == toset(["run.services.get", "run.services.update"])
    error_message = "Updates should be scoped to one service."
  }
  assert {
    condition     = google_storage_bucket.state.versioning[0].enabled && google_storage_bucket.state.public_access_prevention == "enforced" && google_storage_bucket.state.uniform_bucket_level_access && google_storage_bucket_iam_member.state[0].role == "roles/storage.objectAdmin"
    error_message = "Deployment state must be private and versioned, with object-only rights."
  }
  assert {
    condition = (
      output.public_host == "immuneroutes.org" &&
      output.service_url == "https://immuneroutes.org" &&
      output.cloud_run_url == "https://immune-graph-123456789012.europe-west4.run.app" &&
      output.image_repository == "europe-west4-docker.pkg.dev/atlas-example/immune-graph/immune-graph" &&
      length(google_cloud_run_domain_mapping.app) == 0
    )
    error_message = "The build needs the production domain and matching project endpoints before mapping."
  }
  assert {
    condition = alltrue([
      for widget in jsondecode(google_monitoring_dashboard.service.dashboard_json).gridLayout.widgets :
      strcontains(widget.xyChart.dataSets[0].timeSeriesQuery.timeSeriesFilter.filter, "resource.labels.service_name = \"immune-graph\"") &&
      strcontains(widget.xyChart.dataSets[0].timeSeriesQuery.timeSeriesFilter.filter, "resource.labels.location = \"europe-west4\"")
    ])
    error_message = "Both charts must filter this service and region."
  }
}

run "staging_identity" {
  command = plan
  variables {
    environment           = "staging"
    project_id            = "atlas-staging"
    enable_domain_mapping = true
  }
  assert {
    condition = (
      output.service_url == "https://staging.immuneroutes.org" &&
      google_cloud_run_domain_mapping.app[0].name == "staging.immuneroutes.org" &&
      google_cloud_run_domain_mapping.app[0].metadata[0].namespace == "atlas-staging" &&
      google_cloud_run_domain_mapping.app[0].location == "europe-west4" &&
      google_cloud_run_domain_mapping.app[0].spec[0].route_name == "immune-graph" &&
      google_cloud_run_domain_mapping.app[0].spec[0].certificate_mode == "AUTOMATIC" &&
      google_cloud_run_domain_mapping.app[0].deletion_policy == "PREVENT"
    )
    error_message = "The staging domain must route exclusively to its own service with managed TLS."
  }
  assert {
    condition = (
      google_iam_workload_identity_pool_provider.github[0].workload_identity_pool_provider_id == "staging" &&
      endswith(google_iam_workload_identity_pool_provider.github[0].attribute_condition, " && assertion.environment == 'staging'") &&
      !strcontains(google_iam_workload_identity_pool_provider.github[0].attribute_condition, "production")
    )
    error_message = "The staging provider should accept only the staging environment."
  }
}

run "reject_premature_domain_mapping" {
  command = plan
  variables {
    first_deploy          = true
    enable_domain_mapping = true
  }
  expect_failures = [var.enable_domain_mapping]
}

run "reject_unknown_environment" {
  command = plan
  variables {
    environment = "preview"
  }
  expect_failures = [var.environment]
}

run "bootstrap_once" {
  command = plan
  variables {
    first_deploy    = true
    billing_account = "ABCDEF-123456-ABCDEF"
  }
  assert {
    condition     = length(google_project_iam_member.initial) == 1 && length(google_billing_budget.project) == 1
    error_message = "First release should permit creation and enable optional budget alerts."
  }
}

run "reject_mutable_owner_name" {
  command = plan
  variables {
    github_owner_id = "example"
  }
  expect_failures = [var.github_owner_id]
}

run "operator_only" {
  command = plan
  variables {
    github_enabled       = false
    github_repository    = null
    github_owner_id      = null
    github_repository_id = null
  }
  assert {
    condition = alltrue([
      length(google_service_account.deploy) == 0,
      length(google_iam_workload_identity_pool.github) == 0,
      length(google_service_account_iam_member.github) == 0,
      length(google_project_iam_member.initial) == 0,
      length(google_cloud_run_v2_service_iam_member.update) == 0,
      length(google_storage_bucket_iam_member.state) == 0,
      length(google_artifact_registry_repository_iam_member.push) == 0,
    ])
    error_message = "Manual deployments must not create GitHub trust or CI access."
  }
}
