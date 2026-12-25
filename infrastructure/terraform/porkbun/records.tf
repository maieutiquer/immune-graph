locals {
  domain = "immuneroutes.org"
  records = merge(
    { for n in [32, 34, 36, 38] : "a_${n}" => {
      subdomain = "", type = "A", content = "216.239.${n}.21"
    } },
    { for n in [32, 34, 36, 38] : "aaaa_${n}" => {
      subdomain = "", type = "AAAA", content = "2001:4860:4802:${n}::15"
    } },
    {
      caa_google       = { subdomain = "", type = "CAA", content = "0 issue \"pki.goog\"" }
      caa_lets         = { subdomain = "", type = "CAA", content = "0 issue \"letsencrypt.org\"" }
      caa_wild         = { subdomain = "", type = "CAA", content = "0 issuewild \";\"" }
      www              = { subdomain = "www", type = "CNAME", content = "ghs.googlehosted.com" }
      staging          = { subdomain = "staging", type = "CNAME", content = "ghs.googlehosted.com" }
      rsend_production = { subdomain = "rsend.auth", type = "CNAME", content = "rsend-euw1.forge.rmta.net" }
      rsend_staging    = { subdomain = "rsend.staging-auth", type = "CNAME", content = "rsend-euw1.forge.rmta.net" }
      send_production  = { subdomain = "send.auth", type = "CNAME", content = "send.forge.rmta.net" }
      send_staging     = { subdomain = "send.staging-auth", type = "CNAME", content = "send.forge.rmta.net" }
      dkim_production  = { subdomain = "resend._domainkey.auth", type = "TXT", content = var.txt.dkim_production }
      dkim_staging     = { subdomain = "resend._domainkey.staging-auth", type = "TXT", content = var.txt.dkim_staging }
      spf              = { subdomain = "", type = "TXT", content = "v=spf1 -all" }
      dmarc            = { subdomain = "_dmarc", type = "TXT", content = "v=DMARC1; p=reject; sp=reject;" }
      google           = { subdomain = "", type = "TXT", content = var.txt.google }
    }
  )
  # A changed ID must produce a new address, so prevent_destroy protects
  # previously imported IDs even if a future operator changes the input map.
  by_id = { for key, id in var.record_ids : id => key... }
}

variable "record_ids" {
  description = "Existing numeric Porkbun DNS record IDs matching terraform.tfvars.example."
  type        = map(string)
  nullable    = false

  validation {
    condition = (
      toset(keys(var.record_ids)) == toset(keys(local.records)) &&
      length(distinct(values(var.record_ids))) == length(var.record_ids) &&
      alltrue([for id in values(var.record_ids) : can(regex("^[1-9][0-9]{0,17}$", id))])
    )
    error_message = "Supply one distinct numeric ID from Porkbun for each configured record. Do not guess missing IDs."
  }
}

variable "txt" {
  description = "Exact published TXT values, without DNS presentation quotes. These public values are stored in the local state."
  type = object({
    google          = string
    dkim_production = string
    dkim_staging    = string
  })
  nullable = false
  validation {
    condition = (
      can(regex("^google-site-verification=[A-Za-z0-9_-]+$", var.txt.google)) &&
      alltrue([for value in [var.txt.dkim_production, var.txt.dkim_staging] : can(regex("^p=[A-Za-z0-9+/]+=*$", value))])
    )
    error_message = "Use the published Google verification and DKIM public keys in the expected format."
  }
}

import {
  for_each = local.by_id
  to       = porkbun_dns_record.public[each.key]
  id       = "${local.domain}:${each.key}"
}

# Import with read-only credentials. Review any content or TTL drift before
# granting write access. Never silently retarget an ID to another host or type.
resource "porkbun_dns_record" "public" {
  for_each  = { for id, names in local.by_id : id => local.records[names[0]] }
  domain    = local.domain
  subdomain = each.value.subdomain
  type      = each.value.type
  content   = each.value.content
  ttl       = 600

  lifecycle {
    prevent_destroy = true
    ignore_changes  = [subdomain, type]
    precondition {
      condition     = terraform.workspace == "default"
      error_message = "The zone is shared. Use only the default workspace."
    }
    postcondition {
      condition = (
        self.subdomain == each.value.subdomain && self.type == each.value.type && self.ttl == 600 &&
        (self.type == "CNAME" ? trimsuffix(self.content, ".") : self.content) == each.value.content
      )
      error_message = "Imported DNS record does not match the expected host, type, content or TTL. Review the ID and actual DNS before proceeding."
    }
  }
}
