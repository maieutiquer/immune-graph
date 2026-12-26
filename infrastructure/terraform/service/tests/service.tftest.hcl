mock_provider "google" {
  mock_data "google_project" {
    defaults = {
      number = "123456789012"
    }
  }
}

variables {
  source_sha                  = "1234567890123456789012345678901234567890"
  region                      = "europe-west4"
  database_secret_version     = "7"
  auth_secret_version         = "13"
  google_oauth_secret_version = "17"
  project_id                  = "atlas-example"
  image                       = "europe-west4-docker.pkg.dev/atlas-example/immune-routes/immune-routes@sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
}

run "bounded_public_service" {
  command = plan
  assert {
    condition = {
      for env in google_cloud_run_v2_service.app.template[0].containers[0].env :
      env.name => env.value if env.value != null
      } == {
      RELEASE_SHA          = var.source_sha
      GOOGLE_CLOUD_PROJECT = var.project_id
      APP_ENV              = "production"
      BETTER_AUTH_URL      = output.service_url
      PASSKEYS_ENABLED     = "true"
      COMMENTARY_ENABLED   = tostring(var.commentary_enabled.production)
    }
    error_message = "Only the public source SHA, project, environment, canonical authentication URL and public feature flags may be plaintext."
  }
  assert {
    condition = {
      for env in google_cloud_run_v2_service.app.template[0].containers[0].env :
      env.name => env.value_source[0].secret_key_ref[0] if env.value == null
      } == {
      DATABASE_URL       = { secret = "immune-routes-database-url", version = "7" }
      BETTER_AUTH_SECRET = { secret = "immune-routes-auth-secret", version = "13" }
      GOOGLE_OAUTH_JSON  = { secret = "immune-routes-google-oauth", version = "17" }
    }
    error_message = "Each secret must reference its own pinned version."
  }
  assert {
    condition     = google_cloud_run_v2_service.app.invoker_iam_disabled && google_cloud_run_v2_service.app.deletion_protection && google_cloud_run_v2_service.app.scaling[0].min_instance_count == 0 && google_cloud_run_v2_service.app.scaling[0].max_instance_count == 2
    error_message = "The public service should scale to zero and limit active instances."
  }
  assert {
    condition     = google_cloud_run_v2_service.app.template[0].service_account == "immune-routes-runtime@atlas-example.iam.gserviceaccount.com" && google_cloud_run_v2_service.app.template[0].containers[0].resources[0].cpu_idle
    error_message = "Use the unprivileged runtime identity with request-based CPU."
  }
  assert {
    condition = (
      output.public_host == "www.immuneroutes.org" &&
      output.service_url == "https://www.immuneroutes.org" &&
      output.cloud_run_url == "https://immune-routes-123456789012.europe-west4.run.app" &&
      google_cloud_run_v2_service.app.template[0].containers[0].ports[0].container_port == 8080 &&
      google_cloud_run_v2_service.app.template[0].containers[0].startup_probe[0].http_get[0].path == "/health"
    )
    error_message = "The deterministic hostname, port or probe no longer matches the delivery contract."
  }
}

run "staging_service" {
  command = plan
  override_data {
    target = data.google_project.target
    values = { number = "222222222222" }
  }
  variables {
    commentary_enabled = { staging = false, production = true }
    project_id         = "atlas-staging"
    environment        = "staging"
    image              = "europe-west4-docker.pkg.dev/atlas-staging/immune-routes/immune-routes@sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  }
  assert {
    condition = (
      google_cloud_run_v2_service.app.name == "immune-routes" &&
      google_cloud_run_v2_service.app.template[0].service_account == "immune-routes-runtime@atlas-staging.iam.gserviceaccount.com" &&
      output.cloud_run_url == "https://immune-routes-222222222222.europe-west4.run.app" &&
      one([for env in google_cloud_run_v2_service.app.template[0].containers[0].env : env.value if env.name == "COMMENTARY_ENABLED"]) == "false" &&
      one([for env in google_cloud_run_v2_service.app.template[0].containers[0].env : env.value if env.name == "PASSKEYS_ENABLED"]) == "true" &&
      one([for env in google_cloud_run_v2_service.app.template[0].containers[0].env : env.value if env.name == "BETTER_AUTH_URL"]) == "https://staging.immuneroutes.org" &&
      one([for env in google_cloud_run_v2_service.app.template[0].containers[0].env : env.value if env.name == "APP_ENV"]) == "staging"
    )
    error_message = "The staging service must run with its own identity and environment."
  }
}

run "public_capture_token" {
  command = plan
  variables {
    posthog_project_token = "phc_abcdefghijklmnopqrstuvwxyz"
  }
  assert {
    condition     = one([for env in google_cloud_run_v2_service.app.template[0].containers[0].env : env.value if env.name == "POSTHOG_PROJECT_TOKEN"]) == var.posthog_project_token
    error_message = "Pass the configured public token only at runtime."
  }
}

run "reject_private_token" {
  command = plan
  variables {
    posthog_project_token = "private-api-key"
  }
  expect_failures = [var.posthog_project_token]
}

run "reject_unknown_environment" {
  command = plan
  variables {
    environment = "preview"
  }
  expect_failures = [var.environment]
}

run "reject_floating_secret_version" {
  command = plan
  variables {
    database_secret_version = "latest"
  }
  expect_failures = [var.database_secret_version]
}

run "reject_zero_version" {
  command = plan
  variables {
    database_secret_version = "0"
  }
  expect_failures = [var.database_secret_version]
}

run "reject_floating_auth_version" {
  command = plan
  variables {
    auth_secret_version = "latest"
  }
  expect_failures = [var.auth_secret_version]
}

run "reject_zero_auth_version" {
  command = plan
  variables {
    auth_secret_version = "0"
  }
  expect_failures = [var.auth_secret_version]
}

run "reject_floating_google_oauth_version" {
  command = plan
  variables {
    google_oauth_secret_version = "latest"
  }
  expect_failures = [var.google_oauth_secret_version]
}

run "reject_zero_google_oauth_version" {
  command = plan
  variables {
    google_oauth_secret_version = "0"
  }
  expect_failures = [var.google_oauth_secret_version]
}

run "reject_tag" {
  command = plan
  variables {
    image = "europe-west4-docker.pkg.dev/atlas-example/immune-routes/immune-routes:latest"
  }
  expect_failures = [var.image]
}

run "reject_untrusted_repository" {
  command = plan
  variables {
    image = "europe-west4-docker.pkg.dev/other-project/immune-routes/immune-routes@sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  }
  expect_failures = [var.image]
}

run "verify_without_public_traffic" {
  command = plan
  variables {
    preview = { serving = "immune-routes-00003-abc", tag = "verify-123-1" }
  }
  assert {
    condition = (
      length(google_cloud_run_v2_service.app.traffic) == 2 &&
      google_cloud_run_v2_service.app.traffic[0].revision == var.preview.serving &&
      google_cloud_run_v2_service.app.traffic[0].percent == 100 &&
      google_cloud_run_v2_service.app.traffic[1].type == "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST" &&
      google_cloud_run_v2_service.app.traffic[1].tag == var.preview.tag &&
      google_cloud_run_v2_service.app.traffic[1].percent == 0
    )
    error_message = "Candidates must be reachable by tag without moving normal traffic."
  }
}

run "retire_preview_without_promoting_latest" {
  command = plan
  variables {
    preview = { serving = "immune-routes-00003-abc" }
  }
  assert {
    condition = (
      length(google_cloud_run_v2_service.app.traffic) == 1 &&
      google_cloud_run_v2_service.app.traffic[0].revision == var.preview.serving &&
      google_cloud_run_v2_service.app.traffic[0].type == "TRAFFIC_TARGET_ALLOCATION_TYPE_REVISION" &&
      google_cloud_run_v2_service.app.traffic[0].percent == 100 &&
      google_cloud_run_v2_service.app.traffic[0].tag == null
    )
    error_message = "Removing the tag must leave traffic pinned to the original serving revision."
  }
}

run "public_contact_page" {
  command = plan
  variables {
    public_operator_details = "Example Operator"
    public_contact_email    = "support@example.org"
  }
  assert {
    condition = { for env in google_cloud_run_v2_service.app.template[0].containers[0].env :
      env.name => env.value if startswith(env.name, "PUBLIC_")
      } == {
      PUBLIC_OPERATOR_DETAILS = var.public_operator_details
      PUBLIC_CONTACT_EMAIL    = var.public_contact_email
    }
    error_message = "Only publish the configured operator details and mailbox."
  }
}

run "reject_mailto_parameters" {
  command = plan
  variables {
    public_contact_email = "support@example.org?cc=other@example.org"
  }
  expect_failures = [var.public_contact_email]
}
