# Porkbun owns the associated ALIAS and ACME validation records.
# v1.3.3 imports by apex instead of subdomain. See HOSTING.md before adoption.
resource "porkbun_url_forward" "www" {
  domain       = local.domain
  subdomain    = "www"
  location     = "https://${local.domain}"
  type         = "permanent"
  include_path = true
  wildcard     = false

  lifecycle {
    prevent_destroy = true
    precondition {
      condition     = terraform.workspace == "default"
      error_message = "The zone is shared. Use only the default workspace."
    }
  }
}
