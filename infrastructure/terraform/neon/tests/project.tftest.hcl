mock_provider "neon" {}

variables {
  org_id = "org-atlas-example"
}

run "dedicated_project" {
  command = plan

  assert {
    condition     = neon_project.atlas.name == "immune-routes-${terraform.workspace}-pg19" && neon_project.atlas.org_id == "org-atlas-example"
    error_message = "The selected workspace must have its own project in the intended organization."
  }
  assert {
    condition     = neon_project.atlas.region_id == "aws-us-east-2" && neon_project.atlas.pg_version == 19 && neon_project.atlas.database_name == "neondb"
    error_message = "Use the neondb database on PostgreSQL 19 in AWS Ohio."
  }
}

run "reject_missing_organization" {
  command = plan
  variables {
    org_id = ""
  }
  expect_failures = [var.org_id]
}
