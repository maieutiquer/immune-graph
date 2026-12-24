mock_provider "neon" {}

variables {
  org_id = "org-atlas-example"
}

run "dedicated_project" {
  command = plan

  assert {
    condition     = neon_project.atlas.name == "immune-graph-${terraform.workspace}" && neon_project.atlas.org_id == "org-atlas-example"
    error_message = "The selected workspace must have its own project in the intended organization."
  }
  assert {
    condition     = neon_project.atlas.region_id == "aws-us-east-2" && neon_project.atlas.pg_version == 18 && neon_project.atlas.database_name == "neondb"
    error_message = "Use the neondb database on Postgres 18 in AWS Ohio."
  }
}

run "reject_missing_organization" {
  command = plan
  variables {
    org_id = ""
  }
  expect_failures = [var.org_id]
}
