terraform {
  required_version = "~> 1.17.3"
  required_providers {
    porkbun = {
      source  = "marcfrederick/porkbun"
      version = "1.3.3"
    }
  }
}

# Operator-only. Use an immuneroutes.org-only read-only key for adoption.
# Credentials come from PORKBUN_API_KEY and PORKBUN_SECRET_API_KEY.
provider "porkbun" {}
