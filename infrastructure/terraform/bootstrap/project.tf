variable "environment" {
  description = "GitHub environment allowed to deploy to this dedicated project."
  type        = string
  default     = "production"
  nullable    = false
  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "Use staging or production."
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
  type    = string
  default = "europe-west4"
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
  image_repository = "${var.region}-docker.pkg.dev/${var.project_id}/${local.name}/${local.name}"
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
  value = "https://${local.public_host}"
}

variable "github_enabled" {
  description = "Create GitHub federation and the deployment identity. Disable for manual deployments."
  type        = bool
  default     = true
}

variable "github_repository" {
  default     = null
  description = "Case-sensitive owner/repository as returned by the GitHub API."
  type        = string
  validation {
    condition     = !var.github_enabled || can(regex("^[A-Za-z0-9-]+/[A-Za-z0-9_.-]+$", var.github_repository))
    error_message = "Use owner/repository."
  }
}

variable "github_repository_id" {
  default = null
  type    = string
  validation {
    condition     = !var.github_enabled || can(regex("^[1-9][0-9]*$", var.github_repository_id))
    error_message = "Use the immutable numeric GitHub repository ID."
  }
}

variable "github_owner_id" {
  default = null
  type    = string
  validation {
    condition     = !var.github_enabled || can(regex("^[1-9][0-9]*$", var.github_owner_id))
    error_message = "Use the immutable numeric GitHub owner ID."
  }
}

variable "first_deploy" {
  description = "Temporarily allow service creation and initial public access. Set false once deployed."
  type        = bool
}

variable "billing_account" {
  description = "Optional billing account ID (without billingAccounts/) to enable a project budget."
  type        = string
  default     = null
}

resource "google_project_service" "api" {
  for_each = toset(concat([
    "artifactregistry.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "clouderrorreporting.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "storage.googleapis.com",
    "sts.googleapis.com",
  ], var.billing_account == null ? [] : ["billingbudgets.googleapis.com"]))
  service            = each.value
  disable_on_destroy = false
}

resource "google_billing_budget" "project" {
  count           = var.billing_account == null ? 0 : 1
  depends_on      = [google_project_service.api]
  billing_account = var.billing_account
  display_name    = "Immune Routes (${var.project_id})"
  budget_filter {
    projects = ["projects/${data.google_project.target.number}"]
  }
  amount {
    specified_amount {
      units = "5"
    }
  }
  threshold_rules {
    threshold_percent = 0.2
  }
  threshold_rules {
    threshold_percent = 1.0
  }
}

output "environment" {
  value = var.environment
}

output "project_id" {
  value = var.project_id
}

output "region" {
  value = var.region
}

output "image_repository" {
  value = local.image_repository
}
