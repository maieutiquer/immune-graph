# Override the imported resources explicitly. Mock providers cannot call ImportState.
mock_provider "porkbun" {}
override_resource {
  target = porkbun_dns_record.public
}

variables {
  txt = {
    google          = "google-site-verification=placeholder"
    dkim_production = "p=EXAMPLE"
    dkim_staging    = "p=EXAMPLE2"
  }
  record_ids = {
    a_32             = "101"
    a_34             = "102"
    a_36             = "103"
    a_38             = "104"
    aaaa_32          = "105"
    aaaa_34          = "106"
    aaaa_36          = "107"
    aaaa_38          = "108"
    staging          = "109"
    send_production  = "110"
    send_staging     = "111"
    dkim_production  = "112"
    dkim_staging     = "113"
    google           = "114"
    dmarc            = "115"
    rsend_production = "116"
    rsend_staging    = "117"
    spf              = "118"
    caa_google       = "120"
    caa_lets         = "121"
    caa_wild         = "122"
    www              = "119"
  }
}

run "public_dns_only" {
  command = plan
  assert {
    condition = (
      length(porkbun_dns_record.public) == 22 &&
      alltrue([for id in ["120", "121", "122"] : porkbun_dns_record.public[id].type == "CAA" && porkbun_dns_record.public[id].subdomain == ""]) &&
      porkbun_dns_record.public["120"].content == "0 issue \"pki.goog\"" &&
      porkbun_dns_record.public["121"].content == "0 issue \"letsencrypt.org\"" &&
      porkbun_dns_record.public["122"].content == "0 issuewild \";\"" &&
      alltrue([for r in porkbun_dns_record.public : r.domain == "immuneroutes.org" && r.ttl == 600]) &&
      porkbun_dns_record.public["101"].content == "216.239.32.21" &&
      porkbun_dns_record.public["108"].content == "2001:4860:4802:38::15" &&
      porkbun_dns_record.public["109"].content == "ghs.googlehosted.com" &&
      porkbun_dns_record.public["110"].subdomain == "send.auth" &&
      porkbun_dns_record.public["111"].subdomain == "send.staging-auth" &&
      porkbun_dns_record.public["112"].subdomain == "resend._domainkey.auth" &&
      porkbun_dns_record.public["113"].subdomain == "resend._domainkey.staging-auth" &&
      porkbun_dns_record.public["114"].content == var.txt.google &&
      porkbun_dns_record.public["115"].subdomain == "_dmarc" &&
      porkbun_dns_record.public["115"].content == "v=DMARC1; p=reject; sp=reject;" &&
      porkbun_dns_record.public["118"].subdomain == "" &&
      porkbun_dns_record.public["118"].type == "TXT" &&
      porkbun_dns_record.public["118"].content == "v=spf1 -all" &&
      alltrue([for r in porkbun_dns_record.public : r.subdomain != "*"]) &&
      porkbun_dns_record.public["116"].subdomain == "rsend.auth" &&
      porkbun_dns_record.public["117"].subdomain == "rsend.staging-auth" &&
      alltrue([for id in ["116", "117"] : porkbun_dns_record.public[id].content == "rsend-euw1.forge.rmta.net"])
    )
    error_message = "Audit exactly the intended web, ownership, sender and DMARC records."
  }
  assert {
    condition = (
      porkbun_dns_record.public["119"].subdomain == "www" &&
      porkbun_dns_record.public["119"].type == "CNAME" &&
      porkbun_dns_record.public["119"].content == "ghs.googlehosted.com"
    )
    error_message = "The production CNAME must target Google directly."
  }
}

run "reject_missing_ids" {
  command = plan
  variables {
    record_ids = {}
  }
  expect_failures = [var.record_ids]
}

run "reject_duplicate_ids" {
  command = plan
  variables {
    record_ids = merge(var.record_ids, { staging = "101" })
  }
  expect_failures = [var.record_ids]
}

run "reject_malformed_txt" {
  command = plan
  variables {
    txt = merge(var.txt, { dkim_staging = "invalid" })
  }
  expect_failures = [var.txt]
}

run "reject_unverified_ownership" {
  command = plan
  variables {
    txt = merge(var.txt, { google = "not-a-verification" })
  }
  expect_failures = [var.txt]
}
