variable "public_operator_details" {
  description = "Optional public contact page text. Only publish approved business details."
  type        = string
  default     = ""
  nullable    = false
}

variable "public_contact_email" {
  description = "Optional monitored public support and privacy mailbox."
  type        = string
  default     = ""
  nullable    = false
  validation {
    condition     = var.public_contact_email == "" || can(regex("^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$", var.public_contact_email))
    error_message = "Use one public mailbox without display names or parameters."
  }
}

variable "posthog_project_token" {
  description = "Optional browser-public PostHog token. Never use a personal API key."
  type        = string
  default     = ""
  nullable    = false
  validation {
    condition     = var.posthog_project_token == "" || can(regex("^phc_[a-zA-Z0-9]{20,128}$", var.posthog_project_token))
    error_message = "Use an empty string or a public project token."
  }
}

variable "environment" {
  description = "Environment served by this dedicated project."
  type        = string
  default     = "production"
  nullable    = false
  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "Use staging or production."
  }
}

variable "commentary_enabled" {
  description = "Offer optional cast commentary on the next release in each environment."
  type        = object({ staging = bool, production = bool })
  default     = { staging = true, production = true }
  nullable    = false
}

variable "database_secret_version" {
  description = "Positive version number of this project's immune-routes-database-url secret."
  type        = string
  nullable    = false
  validation {
    condition     = can(regex("^[1-9][0-9]*$", var.database_secret_version))
    error_message = "Pin a positive numeric Secret Manager version."
  }
}

variable "auth_secret_version" {
  description = "Positive version number of this project's immune-routes-auth-secret secret."
  type        = string
  nullable    = false
  validation {
    condition     = can(regex("^[1-9][0-9]*$", var.auth_secret_version))
    error_message = "Pin a positive numeric Secret Manager version."
  }
}

variable "google_oauth_secret_version" {
  description = "Positive version number of this project's immune-routes-google-oauth secret."
  type        = string
  nullable    = false
  validation {
    condition     = can(regex("^[1-9][0-9]*$", var.google_oauth_secret_version))
    error_message = "Pin a positive numeric Secret Manager version."
  }
}

variable "project_id" {
  description = "Dedicated Google Cloud project ID."
  type        = string
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{4,28}[a-z0-9]$", var.project_id))
    error_message = "Use an existing project ID, not a number."
  }
}

variable "region" {
  type     = string
  nullable = false
  validation {
    condition     = can(regex("^[a-z]+-[a-z]+[0-9]+$", var.region))
    error_message = "Use a Google Cloud region, e.g. europe-west4."
  }
}

data "google_project" "target" {
  project_id = var.project_id
}

locals {
  name             = "immune-routes"
  host_label       = "${local.name}-${data.google_project.target.number}"
  public_host      = var.environment == "production" ? "www.immuneroutes.org" : "staging.immuneroutes.org"
  service_url      = "https://${local.public_host}"
  image_repository = "${var.region}-docker.pkg.dev/${var.project_id}/${local.name}/${local.name}"
}

output "environment" {
  value = var.environment
}

output "public_host" {
  value = local.public_host
}

output "cloud_run_url" {
  value = "https://${local.host_label}.${var.region}.run.app"
  precondition {
    condition     = length(local.host_label) <= 63
    error_message = "Cloud Run deterministic hostname exceeds its DNS label limit."
  }
}

output "service_url" {
  value = local.service_url
}

variable "source_sha" {
  description = "Original source commit verified against both manifest attestations."
  type        = string
  nullable    = false
  validation {
    condition     = can(regex("^[0-9a-f]{40}$", var.source_sha))
    error_message = "Use a full Git commit SHA."
  }
}

variable "image" {
  type        = string
  description = "Artifact Registry image by full SHA-256 digest."
  validation {
    condition     = startswith(var.image, "${local.image_repository}@") && can(regex("^sha256:[a-f0-9]{64}$", trimprefix(var.image, "${local.image_repository}@")))
    error_message = "Deploy only this project's immune-routes image by immutable SHA-256 digest."
  }
}

variable "preview" {
  description = "Pin traffic to the serving revision. Omit the tag to retire a failed preview."
  type = object({
    serving = string
    tag     = optional(string)
  })
  default = null
  validation {
    condition = var.preview == null ? true : (
      can(regex("^immune-routes-[a-z0-9-]+$", var.preview.serving)) &&
      (var.preview.tag == null || can(regex("^verify-[0-9]+-[0-9]+$", var.preview.tag)))
    )
    error_message = "Use an immune-routes service revision and a run-specific traffic tag."
  }
}

resource "google_cloud_run_v2_service" "app" {
  project              = var.project_id
  name                 = local.name
  location             = var.region
  ingress              = "INGRESS_TRAFFIC_ALL"
  invoker_iam_disabled = true
  deletion_protection  = true

  scaling {
    min_instance_count = 0
    max_instance_count = 2
  }

  template {
    service_account                  = "immune-routes-runtime@${var.project_id}.iam.gserviceaccount.com"
    timeout                          = "30s"
    max_instance_request_concurrency = 40
    containers {
      image = var.image

      env {
        name  = "RELEASE_SHA"
        value = var.source_sha
      }

      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = var.project_id
      }

      dynamic "env" {
        for_each = { for key, value in {
          PUBLIC_OPERATOR_DETAILS = var.public_operator_details
          PUBLIC_CONTACT_EMAIL    = var.public_contact_email
        } : key => value if value != "" }
        content {
          name  = env.key
          value = env.value
        }
      }

      dynamic "env" {
        for_each = var.posthog_project_token == "" ? [] : [var.posthog_project_token]
        content {
          name  = "POSTHOG_PROJECT_TOKEN"
          value = env.value
        }
      }

      env {
        name  = "APP_ENV"
        value = var.environment
      }

      env {
        name  = "BETTER_AUTH_URL"
        value = local.service_url
      }

      env {
        name  = "COMMENTARY_ENABLED"
        value = tostring(var.commentary_enabled[var.environment])
      }

      # Apply the passkey migration with the database owner before deploying.
      env {
        name  = "PASSKEYS_ENABLED"
        value = "true"
      }

      env {
        name = "BETTER_AUTH_SECRET"
        value_source {
          secret_key_ref {
            secret  = "immune-routes-auth-secret"
            version = var.auth_secret_version
          }
        }
      }

      env {
        name = "GOOGLE_OAUTH_JSON"
        value_source {
          secret_key_ref {
            secret  = "immune-routes-google-oauth"
            version = var.google_oauth_secret_version
          }
        }
      }

      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = "immune-routes-database-url"
            version = var.database_secret_version
          }
        }
      }

      ports {
        container_port = 8080
      }

      resources {
        cpu_idle          = true
        startup_cpu_boost = false
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      startup_probe {
        initial_delay_seconds = 0
        timeout_seconds       = 2
        period_seconds        = 3
        failure_threshold     = 10
        http_get {
          path = "/health"
          port = 8080
        }
      }
    }
  }

  traffic {
    type     = var.preview == null ? "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST" : "TRAFFIC_TARGET_ALLOCATION_TYPE_REVISION"
    revision = var.preview == null ? null : var.preview.serving
    percent  = 100
  }
  dynamic "traffic" {
    for_each = try(var.preview.tag, null) == null ? [] : [var.preview]
    content {
      type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
      tag     = traffic.value.tag
      percent = 0
    }
  }
}

output "deployed_image" {
  value = google_cloud_run_v2_service.app.template[0].containers[0].image
}
