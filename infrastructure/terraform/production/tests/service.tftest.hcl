mock_provider "google" {
  mock_data "google_project" {
    defaults = {
      number = "123456789012"
    }
  }
}

variables {
  project_id = "atlas-example"
  image      = "europe-west4-docker.pkg.dev/atlas-example/immune-graph/immune-graph@sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
}

run "bounded_public_service" {
  command = plan
  assert {
    condition     = google_cloud_run_v2_service.app.invoker_iam_disabled && google_cloud_run_v2_service.app.deletion_protection && google_cloud_run_v2_service.app.scaling[0].min_instance_count == 0 && google_cloud_run_v2_service.app.scaling[0].max_instance_count == 2
    error_message = "The public service should scale to zero and limit active instances."
  }
  assert {
    condition     = google_cloud_run_v2_service.app.template[0].service_account == "immune-graph-runtime@atlas-example.iam.gserviceaccount.com" && google_cloud_run_v2_service.app.template[0].containers[0].resources[0].cpu_idle
    error_message = "Use the unprivileged runtime identity with request-based CPU."
  }
  assert {
    condition     = output.service_url == "https://immune-graph-123456789012.europe-west4.run.app" && google_cloud_run_v2_service.app.template[0].containers[0].ports[0].container_port == 8080 && google_cloud_run_v2_service.app.template[0].containers[0].startup_probe[0].http_get[0].path == "/healthz"
    error_message = "The deterministic hostname, port or probe no longer matches the delivery contract."
  }
}

run "reject_tag" {
  command = plan
  variables {
    image = "europe-west4-docker.pkg.dev/atlas-example/immune-graph/immune-graph:latest"
  }
  expect_failures = [var.image]
}

run "reject_untrusted_repository" {
  command = plan
  variables {
    image = "europe-west4-docker.pkg.dev/other-project/immune-graph/immune-graph@sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  }
  expect_failures = [var.image]
}
