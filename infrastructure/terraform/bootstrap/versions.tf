terraform {
  required_version = "~> 1.17.3"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.12.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
  # Required for the Budgets API with administrator ADC.
  billing_project       = var.project_id
  user_project_override = true
}
