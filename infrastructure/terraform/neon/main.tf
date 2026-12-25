terraform {
  required_version = "~> 1.17.3"
  required_providers {
    neon = {
      source  = "neondatabase/neon"
      version = "0.19.0-beta.5"
    }
  }
}

# Read NEON_API_KEY from the operator's environment. Keep database credentials
# outside Terraform, including outputs and data sources.
provider "neon" {}

variable "org_id" {
  description = "Neon organization ID from the intended organization's Settings page."
  type        = string
  nullable    = false
  validation {
    condition     = can(regex("^org-[a-zA-Z0-9-]+$", var.org_id))
    error_message = "Use the Neon organization ID beginning with org-."
  }
}

resource "neon_project" "atlas" {
  org_id        = var.org_id
  name          = "immune-routes-${terraform.workspace}-pg19"
  region_id     = "aws-us-east-2"
  pg_version    = 19
  database_name = "neondb"

  lifecycle {
    prevent_destroy = true
    precondition {
      condition     = contains(["staging", "production"], terraform.workspace)
      error_message = "Select the staging or production Terraform workspace."
    }
  }
}

output "project_id" {
  value = neon_project.atlas.id
}
