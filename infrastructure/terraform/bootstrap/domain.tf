variable "enable_domain_mapping" {
  description = "Enable after deploying the service and verifying immuneroutes.org ownership in Search Console."
  type        = bool
  default     = false
  nullable    = false
  validation {
    condition     = !var.enable_domain_mapping || !var.first_deploy
    error_message = "Deploy the service first. Enable the mapping when first_deploy is false."
  }
}

# Keep domain ownership and routing under the operator's identity.
resource "google_cloud_run_domain_mapping" "app" {
  count           = var.enable_domain_mapping ? 1 : 0
  name            = local.public_host
  location        = var.region
  deletion_policy = "PREVENT"

  metadata {
    namespace = var.project_id
  }
  spec {
    route_name       = local.name
    certificate_mode = "AUTOMATIC"
  }
}

output "domain_records" {
  description = "Publish all DNS records returned by Cloud Run at the registrar to enable managed HTTPS."
  value       = flatten([for mapping in google_cloud_run_domain_mapping.app : mapping.status[*].resource_records])
}
