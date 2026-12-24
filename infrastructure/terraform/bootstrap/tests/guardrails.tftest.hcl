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
    condition     = output.public_host == "immune-graph-123456789012.europe-west4.run.app" && output.image_repository == "europe-west4-docker.pkg.dev/atlas-example/immune-graph/immune-graph"
    error_message = "The build needs the deterministic service host and matching regional repository."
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
