terraform {
  required_version = "~> 1.17.3"
  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.13.0"
    }
  }
}

# Operator credentials come only from GITHUB_TOKEN.
provider "github" {
  owner = "maieutiquer"
}
