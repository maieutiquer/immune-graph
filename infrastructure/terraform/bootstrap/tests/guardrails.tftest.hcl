mock_provider "google" {
  mock_data "google_project" {
    defaults = {
      number = "123456789012"
    }
  }
}

variables {
  region               = "europe-west4"
  project_id           = "atlas-example"
  github_repository    = "example/immune-routes"
  github_owner_id      = "1001"
  github_repository_id = "2002"
  first_deploy         = false
}

run "restricted_deployment" {
  command = plan
  assert {
    condition = (
      google_project_iam_member_remove.default_compute_editor.project == var.project_id &&
      google_project_iam_member_remove.default_compute_editor.role == "roles/editor" &&
      google_project_iam_member_remove.default_compute_editor.member == "serviceAccount:123456789012-compute@developer.gserviceaccount.com"
    )
    error_message = "Remove only the default Compute account's project-wide Editor grant."
  }
  override_resource {
    target          = google_service_account.deploy[0]
    override_during = plan
    values = {
      name  = "projects/atlas-example/serviceAccounts/immune-routes-deploy@atlas-example.iam.gserviceaccount.com"
      email = "immune-routes-deploy@atlas-example.iam.gserviceaccount.com"
    }
  }
  override_resource {
    target          = google_iam_workload_identity_pool.github[0]
    override_during = plan
    values = {
      name = "projects/123456789012/locations/global/workloadIdentityPools/immune-routes-github"
    }
  }
  override_resource {
    target          = google_service_account.runtime
    override_during = plan
    values = {
      name  = "projects/atlas-example/serviceAccounts/immune-routes-runtime@atlas-example.iam.gserviceaccount.com"
      email = "immune-routes-runtime@atlas-example.iam.gserviceaccount.com"
    }
  }
  override_resource {
    target          = google_secret_manager_secret.app["database"]
    override_during = plan
    values = {
      id = "projects/atlas-example/secrets/immune-routes-database-url"
    }
  }
  override_resource {
    target          = google_secret_manager_secret.app["auth"]
    override_during = plan
    values = {
      id = "projects/atlas-example/secrets/immune-routes-auth-secret"
    }
  }
  override_resource {
    target          = google_secret_manager_secret.app["google_oauth"]
    override_during = plan
    values = {
      id = "projects/atlas-example/secrets/immune-routes-google-oauth"
    }
  }
  assert {
    condition = alltrue([
      contains(keys(google_project_service.api), "secretmanager.googleapis.com"),
      output.database_secret_id == "immune-routes-database-url",
      output.auth_secret_id == "immune-routes-auth-secret",
      output.google_oauth_secret_id == "immune-routes-google-oauth",
      google_secret_manager_secret_iam_member.runtime["database"].secret_id == "projects/atlas-example/secrets/immune-routes-database-url",
      google_secret_manager_secret_iam_member.runtime["auth"].secret_id == "projects/atlas-example/secrets/immune-routes-auth-secret",
      google_secret_manager_secret_iam_member.runtime["google_oauth"].secret_id == "projects/atlas-example/secrets/immune-routes-google-oauth",
      alltrue([for grant in google_secret_manager_secret_iam_member.runtime :
        grant.role == "roles/secretmanager.secretAccessor" &&
        grant.member == "serviceAccount:immune-routes-runtime@atlas-example.iam.gserviceaccount.com"
      ]),
    ])
    error_message = "Grant the runtime identity access to its project's database and authentication secrets."
  }
  assert {
    condition     = google_iam_workload_identity_pool_provider.github[0].workload_identity_pool_provider_id == "production"
    error_message = "Existing deployments must keep their production identity."
  }
  assert {
    condition = (
      length(coalesce(google_iam_workload_identity_pool_provider.github[0].oidc[0].allowed_audiences, [])) == 0 &&
      google_iam_workload_identity_pool_provider.github[0].oidc[0].issuer_uri == "https://token.actions.githubusercontent.com" &&
      google_iam_workload_identity_pool_provider.github[0].attribute_mapping["attribute.repository_id"] == "assertion.repository_id" &&
      google_service_account_iam_member.github[0].member == "principalSet://iam.googleapis.com/projects/123456789012/locations/global/workloadIdentityPools/immune-routes-github/attribute.repository_id/2002" &&
      google_service_account_iam_member.github[0].role == "roles/iam.workloadIdentityUser" &&
      google_service_account_iam_member.github[0].service_account_id == google_service_account.deploy[0].name
    )
    error_message = "Only the trusted GitHub repository can impersonate the deployer."
  }
  assert {
    condition = (
      google_service_account_iam_member.act_as_runtime[0].service_account_id == google_service_account.runtime.name &&
      google_service_account_iam_member.act_as_runtime[0].role == "roles/iam.serviceAccountUser" &&
      google_artifact_registry_repository_iam_member.push[0].repository == "immune-routes" &&
      google_artifact_registry_repository_iam_member.push[0].role == "roles/artifactregistry.writer" &&
      alltrue([for member in [
        google_service_account_iam_member.act_as_runtime[0].member,
        google_artifact_registry_repository_iam_member.push[0].member,
        google_storage_bucket_iam_member.state[0].member,
        google_project_iam_member.release[0].member,
        google_cloud_run_v2_service_iam_member.update[0].member,
      ] : member == "serviceAccount:immune-routes-deploy@atlas-example.iam.gserviceaccount.com"])
    )
    error_message = "Bind release privileges only to this project's deployer, with repository-scoped image writes."
  }
  assert {
    condition = google_iam_workload_identity_pool_provider.github[0].attribute_condition == join(" && ", [
      "assertion.repository_id == '2002'",
      "assertion.repository_owner_id == '1001'",
      "assertion.ref == 'refs/heads/main'",
      "assertion.event_name == 'workflow_dispatch'",
      "assertion.workflow_ref == 'example/immune-routes/.github/workflows/deploy.yml@refs/heads/main'",
      "assertion.job_workflow_ref == 'example/immune-routes/.github/workflows/release.yml@refs/heads/main'",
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
    condition     = google_cloud_run_v2_service_iam_member.update[0].name == "immune-routes" && toset(google_project_iam_custom_role.update[0].permissions) == toset(["run.services.get", "run.services.update"])
    error_message = "Updates should be scoped to one service."
  }
  assert {
    condition     = google_storage_bucket.state.versioning[0].enabled && google_storage_bucket.state.public_access_prevention == "enforced" && google_storage_bucket.state.uniform_bucket_level_access && google_storage_bucket_iam_member.state[0].role == "roles/storage.objectAdmin"
    error_message = "Deployment state must be private and versioned, with object-only rights."
  }
  assert {
    condition = (
      output.public_host == "www.immuneroutes.org" &&
      output.service_url == "https://www.immuneroutes.org" &&
      output.cloud_run_url == "https://immune-routes-123456789012.europe-west4.run.app" &&
      output.image_repository == "europe-west4-docker.pkg.dev/atlas-example/immune-routes/immune-routes" &&
      length(google_cloud_run_domain_mapping.app) == 0
    )
    error_message = "The build needs the production domain and matching project endpoints before mapping."
  }
  assert {
    condition = alltrue([
      for widget in jsondecode(google_monitoring_dashboard.service.dashboard_json).gridLayout.widgets :
      alltrue([for clause in [
        "resource.type = \"cloud_run_revision\"",
        "resource.labels.project_id = \"atlas-example\"",
        "resource.labels.service_name = \"immune-routes\"",
        "resource.labels.location = \"europe-west4\"",
      ] : strcontains(try(widget.xyChart.dataSets[0].timeSeriesQuery.timeSeriesFilter.filter, widget.logsPanel.filter), clause)])
    ])
    error_message = "Every chart and log panel must filter this project, service and region."
  }
  assert {
    condition = toset([
      for widget in jsondecode(google_monitoring_dashboard.service.dashboard_json).gridLayout.widgets :
      widget.logsPanel.filter if can(widget.logsPanel)
      ]) == toset([
      "${local.revision_filter} AND jsonPayload.event = (\"atlas_error\" OR \"auth_service_error\" OR \"email_delivery_error\" OR \"readiness_error\")",
      "${local.revision_filter} AND jsonPayload.event = (\"auth_rate_limited\" OR \"auth_budget_exhausted\" OR \"auth_mail_reserve\" OR \"auth_mail_exhausted\")",
      "${local.revision_filter} AND jsonPayload.event = \"slow_response\"",
      "${local.revision_filter} AND jsonPayload.event = \"idle_database_disconnect\"",
    ])
    error_message = "Only show sanitized application events on the dashboard."
  }
  assert {
    condition = toset(flatten([
      for widget in jsondecode(google_monitoring_dashboard.service.dashboard_json).gridLayout.widgets : [
        for series in try(widget.xyChart.dataSets, []) : series.timeSeriesQuery.timeSeriesFilter.filter
        if series.timeSeriesQuery.timeSeriesFilter.aggregation.crossSeriesReducer == "REDUCE_PERCENTILE_95" &&
        series.timeSeriesQuery.timeSeriesFilter.aggregation.perSeriesAligner == "ALIGN_SUM" &&
        contains(series.timeSeriesQuery.timeSeriesFilter.aggregation.groupByFields, "resource.label.revision_name")
      ]
      ])) == toset([
      "metric.type = \"run.googleapis.com/container/memory/utilizations\" AND ${local.revision_filter}",
      "metric.type = \"run.googleapis.com/container/max_request_concurrencies\" AND metric.labels.state = \"active\" AND ${local.revision_filter}",
    ])
    error_message = "Compare memory and active concurrency distributions across serving revisions."
  }
  assert {
    condition = (
      !google_logging_project_exclusion.oauth_callback.disabled &&
      startswith(google_logging_project_exclusion.oauth_callback.filter, "${local.revision_filter} AND (") &&
      strcontains(google_logging_project_exclusion.oauth_callback.filter, "log_id(\"run.googleapis.com/requests\") AND httpRequest.requestUrl =~ \"^${local.oauth_query}\"") &&
      strcontains(google_logging_project_exclusion.oauth_callback.filter, "log_id(\"run.googleapis.com/stdout\") AND textPayload =~ \"^[A-Z]+ ${local.oauth_query}\"") &&
      can(regex("^${local.oauth_query}", "https://www.immuneroutes.org/api/auth/callback/google?state=example")) &&
      can(regex("^[A-Z]+ ${local.oauth_query}", "GET /api/auth/callback/google?code=example 302 - - 40 ms")) &&
      !can(regex("^${local.oauth_query}", "/api/auth/callback/google")) &&
      !can(regex("^${local.oauth_query}", "/api/auth/sign-in/social?next=/api/auth/callback/google?"))
    )
    error_message = "Exclude only callback access entries with query data in this service's two access logs."
  }
}

run "production_domains" {
  command = plan
  variables {
    enable_domain_mapping = true
  }
  assert {
    condition = (
      google_cloud_run_domain_mapping.app[0].name == "immuneroutes.org" &&
      google_cloud_run_domain_mapping.www[0].name == output.public_host &&
      google_cloud_run_domain_mapping.www[0].spec[0].certificate_mode == "AUTOMATIC" &&
      google_cloud_run_domain_mapping.www[0].spec[0].route_name == google_cloud_run_domain_mapping.app[0].spec[0].route_name &&
      google_cloud_run_domain_mapping.www[0].deletion_policy == "PREVENT"
    )
    error_message = "Both production names must route to the same service with managed TLS."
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
      length(google_cloud_run_domain_mapping.www) == 0 &&
      google_cloud_run_domain_mapping.app[0].name == "staging.immuneroutes.org" &&
      google_cloud_run_domain_mapping.app[0].metadata[0].namespace == "atlas-staging" &&
      google_cloud_run_domain_mapping.app[0].location == "europe-west4" &&
      google_cloud_run_domain_mapping.app[0].spec[0].route_name == "immune-routes" &&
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
  assert {
    condition = toset(google_project_iam_custom_role.initial[0].permissions) == toset([
      "run.services.create", "run.services.setIamPolicy", "run.services.get", "run.services.update",
    ])
    error_message = "Keep the temporary creation role limited to initial Cloud Run deployment."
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

run "operator_error_channel" {
  command = plan
  variables {
    error_email = "operator@example.org"
  }
  assert {
    condition = (
      length(google_monitoring_uptime_check_config.public) == 0 &&
      length(google_monitoring_alert_policy.availability) == 0 &&
      length(google_monitoring_alert_policy.service) == 0 &&
      google_monitoring_notification_channel.errors[0].type == "email" &&
      google_monitoring_notification_channel.errors[0].labels["email_address"] == "operator@example.org" &&
      contains(keys(google_project_service.api), "clouderrorreporting.googleapis.com")
    )
    error_message = "Configure an email channel for Error Reporting without an alert policy."
  }
}

run "monitor_mapped_staging" {
  command = plan
  variables {
    environment           = "staging"
    enable_domain_mapping = true
    error_email           = "operator@example.org"
    region                = "us-central1"
  }
  override_resource {
    target          = google_monitoring_notification_channel.errors[0]
    override_during = plan
    values          = { name = "projects/atlas-example/notificationChannels/123" }
  }
  override_resource {
    target          = google_monitoring_uptime_check_config.public[0]
    override_during = plan
    values          = { uptime_check_id = "atlas-health" }
  }
  assert {
    condition = (
      google_monitoring_uptime_check_config.public[0].monitored_resource[0].labels.host == "staging.immuneroutes.org" &&
      google_monitoring_uptime_check_config.public[0].http_check[0].validate_ssl &&
      google_monitoring_uptime_check_config.public[0].http_check[0].use_ssl &&
      google_monitoring_uptime_check_config.public[0].http_check[0].path == "/health" &&
      google_monitoring_uptime_check_config.public[0].period == "300s" &&
      google_monitoring_uptime_check_config.public[0].content_matchers[0].content == jsonencode("ok") &&
      strcontains(one(google_monitoring_alert_policy.availability[0].conditions).condition_threshold[0].filter, "atlas-health")
    )
    error_message = "Use validated public HTTPS with the health payload and alert on that exact check."
  }
  assert {
    condition = (
      alltrue([for p in [google_monitoring_alert_policy.availability[0], google_monitoring_alert_policy.service[0]] :
        one(p.notification_channels) == "projects/atlas-example/notificationChannels/123"
      ]) &&
      length(google_monitoring_alert_policy.service[0].conditions) == 2 &&
      one(google_monitoring_alert_policy.service[0].alert_strategy).auto_close == "1800s" &&
      alltrue([for c in google_monitoring_alert_policy.service[0].conditions :
        strcontains(c.condition_threshold[0].filter, local.revision_filter)
      ])
    )
    error_message = "Route both policies to the operator and scope service metrics to this deployment."
  }
}

run "account_and_access_events" {
  command = plan
  variables {
    error_email = "ops@example.org"
  }
  override_resource {
    target          = google_service_account.runtime
    override_during = plan
    values          = { name = "projects/atlas-example/serviceAccounts/runtime@example.org", email = "runtime@example.org" }
  }
  override_resource {
    target          = google_service_account.deploy[0]
    override_during = plan
    values          = { name = "projects/atlas-example/serviceAccounts/deploy@example.org", email = "deploy@example.org" }
  }
  assert {
    condition = (
      toset(keys(google_project_iam_audit_config.access)) == toset(["secretmanager.googleapis.com", "sts.googleapis.com", "iam.googleapis.com", "run.googleapis.com"]) &&
      alltrue([for config in google_project_iam_audit_config.access :
      toset([for c in config.audit_log_config : c.log_type]) == toset(["DATA_READ", "DATA_WRITE", "ADMIN_READ"])])
    )
    error_message = "Configure Secret Manager, STS, Cloud Run and IAM audit logs. IAM covers optional credential checks."
  }
  assert {
    condition = (
      alltrue([for method in [
        "google.iam.admin.v1.SetIAMPolicy", "google.iam.v1.WorkloadIdentityPools.SetIamPolicy",
        "google.iam.admin.v1.UpdateRole", "storage.setIamPermissions", "google.iam.admin.v1.CreateServiceAccountKey",
        "google.iam.admin.v1.UpdateWorkloadIdentityPoolProvider"
      ] : can(regex(local.identity_method, method))]) &&
      !can(regex(local.identity_method, "google.iam.admin.v1.GetIAMPolicy")) &&
      alltrue([for version in ["v1", "v1beta2"] : can(regex(local.secret_method, "google.cloud.secretmanager.${version}.SecretManagerService.AccessSecretVersion"))]) &&
      !can(regex(local.secret_method, "google.cloud.secretmanager.v1.SecretManagerService.GetSecretVersion"))
    )
    error_message = "Cover policy and role changes and version-independent secret access without matching metadata reads."
  }
  assert {
    condition = (
      alltrue([for method in ["AddSecretVersion", "DestroySecretVersion", "EnableSecretVersion", "UpdateSink", "DeleteExclusion"] :
        can(regex(local.config_method, "service.${method}"))
      ]) &&
      !can(regex(local.config_method, "service.GetSecretVersion")) &&
      can(regex(local.service_method, "google.cloud.run.v1.Services.ReplaceService")) &&
      can(regex(local.service_method, "google.cloud.run.v2.Services.UpdateService")) &&
      !can(regex(local.service_method, "google.cloud.run.v2.Services.GetService")) &&
      length(google_monitoring_alert_policy.incident) == 5 &&
      strcontains(google_monitoring_alert_policy.incident["configuration"].conditions[0].condition_matched_log[0].filter, "NOT protoPayload.authenticationInfo.principalEmail = \"deploy@example.org\"") &&
      alltrue([for method in ["GenerateAccessToken", "GenerateIdToken", "google.iam.credentials.v1.IAMCredentials.GenerateAccessToken", "google.iam.credentials.v1.IAMCredentials.GenerateIdToken"] :
        can(regex(local.token_method, method))
      ]) &&
      !can(regex(local.token_method, "ReGenerateAccessToken")) &&
      !can(regex(local.token_method, "GenerateAccessTokenExtra")) &&
      alltrue([for clause in [local.token_method, "iamcredentials.googleapis.com", "principalEmail =~ \"@\"", "NOT protoPayload.authenticationInfo.principalEmail =~ \"[.]gserviceaccount[.]com$\""] :
        strcontains(google_monitoring_alert_policy.incident["impersonation"].conditions[0].condition_matched_log[0].filter, clause)
      ]) &&
      strcontains(google_monitoring_alert_policy.incident["accounts"].conditions[0].condition_matched_log[0].filter, "auth_mail_reserve") &&
      strcontains(google_monitoring_alert_policy.incident["identity"].conditions[0].condition_matched_log[0].filter, "CreateServiceAccountKey") &&
      strcontains(google_monitoring_alert_policy.incident["secrets"].conditions[0].condition_matched_log[0].filter, "NOT protoPayload.authenticationInfo.principalEmail = \"runtime@example.org\"")
    )
    error_message = "Route account degradation, IAM changes and unexpected secret reads separately."
  }
}

run "no_incident_alert_without_a_recipient" {
  command = plan
  assert {
    condition     = length(google_monitoring_alert_policy.incident) == 0
    error_message = "No recipient is configured."
  }
}
