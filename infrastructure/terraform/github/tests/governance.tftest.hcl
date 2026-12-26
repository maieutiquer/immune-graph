mock_provider "github" {}

# Import blocks require explicit overrides so no provider imports run in tests.
override_resource {
  target = github_repository.app
  values = {
    repo_id   = 1510116203
    full_name = "maieutiquer/immune-routes"
  }
}
override_resource {
  target = github_branch_default.main
}
override_resource {
  target = github_repository_vulnerability_alerts.app
}
override_resource {
  target = github_repository_dependabot_security_updates.app
}
override_resource {
  target = github_actions_repository_permissions.app
}
override_resource {
  target = github_workflow_repository_permissions.app
}
override_resource {
  target = github_repository_ruleset.main
}
override_resource {
  target = github_repository_environment.deploy
}
override_resource {
  target = github_repository_environment_deployment_policy.main
}
override_resource {
  target = github_actions_environment_variable.release
}

variables {
  projects = {
    staging = {
      project_id                  = "immune-routes-staging-abcde"
      project_number              = "11111111111"
      region                      = "us-central1"
      auth_secret_version         = 11
      migration_secret_version    = 14
      database_secret_version     = 12
      google_oauth_secret_version = 13
    }
    production = {
      project_id                  = "immune-routes-production-abcde"
      project_number              = "222222222222"
      region                      = "us-central1"
      auth_secret_version         = 21
      migration_secret_version    = 24
      database_secret_version     = 22
      google_oauth_secret_version = 23
    }
  }
}

run "preserve_release_controls" {
  command = plan

  assert {
    condition = (
      !github_repository.app.allow_merge_commit &&
      !github_repository.app.allow_squash_merge &&
      github_repository.app.allow_rebase_merge &&
      github_repository.app.allow_auto_merge &&
      github_repository.app.allow_update_branch &&
      github_repository.app.delete_branch_on_merge &&
      github_repository_ruleset.main.rules[0].required_linear_history &&
      toset(github_repository_ruleset.main.rules[0].pull_request[0].allowed_merge_methods) == toset(["rebase"])
    )
    error_message = "Require rebase-only merges and linear history on main. Keep auto-merge, branch update suggestions and branch cleanup enabled."
  }

  assert {
    condition = (
      github_repository.app.visibility == "public" &&
      github_repository.app.security_and_analysis[0].secret_scanning[0].status == "enabled" &&
      github_repository.app.security_and_analysis[0].secret_scanning_push_protection[0].status == "enabled" &&
      github_repository_ruleset.main.enforcement == "active" &&
      length(github_repository_ruleset.main.bypass_actors) == 0 &&
      github_repository_ruleset.main.rules[0].pull_request[0].required_review_thread_resolution &&
      github_repository_ruleset.main.rules[0].deletion &&
      github_repository_ruleset.main.rules[0].non_fast_forward &&
      github_repository_ruleset.main.rules[0].pull_request[0].required_approving_review_count == 0 &&
      github_repository_ruleset.main.rules[0].required_status_checks[0].strict_required_status_checks_policy == false &&
      toset([for c in github_repository_ruleset.main.rules[0].required_status_checks[0].required_check : c.context if c.integration_id == 15368]) == toset(["Application", "Terraform", "Image and desktop Chrome"]) &&
      one(github_repository_ruleset.main.rules[0].required_code_scanning[0].required_code_scanning_tool).security_alerts_threshold == "medium_or_higher"
    )
    error_message = "Require all three GitHub Actions checks and code scanning without requiring a branch update after every merge."
  }
  assert {
    condition = (
      github_actions_repository_permissions.app.sha_pinning_required &&
      github_actions_repository_permissions.app.allowed_actions == "selected" &&
      github_actions_repository_permissions.app.allowed_actions_config[0].github_owned_allowed &&
      toset(github_actions_repository_permissions.app.allowed_actions_config[0].patterns_allowed) == toset(["pnpm/setup@*", "google-github-actions/auth@*"]) &&
      !github_actions_repository_permissions.app.allowed_actions_config[0].verified_allowed &&
      github_workflow_repository_permissions.app.default_workflow_permissions == "read" &&
      !github_workflow_repository_permissions.app.can_approve_pull_request_reviews &&
      github_repository.app.security_and_analysis[0].secret_scanning_push_protection[0].status == "enabled" &&
      github_repository_vulnerability_alerts.app.enabled &&
      github_repository_dependabot_security_updates.app.enabled
    )
    error_message = "Keep the Actions allowlist, immutable pins, read-only default and security protections."
  }
  assert {
    condition = (
      length(github_repository_environment.deploy["staging"].reviewers) == 0 &&
      one(github_repository_environment.deploy["production"].reviewers[0].users) == 1476049 &&
      !github_repository_environment.deploy["production"].can_admins_bypass &&
      !github_repository_environment.deploy["production"].prevent_self_review &&
      alltrue([for env, policy in github_repository_environment_deployment_policy.main :
        policy.branch_pattern == "main" && github_repository_environment.deploy[env].deployment_branch_policy[0].custom_branch_policies
      ])
    )
    error_message = "Both environments use main and production requires owner approval without an administrator bypass."
  }
  assert {
    condition = (
      length(github_actions_environment_variable.release) == 20 &&
      github_actions_environment_variable.release["production:GCP_MIGRATION_SECRET_VERSION"].value == "24" &&
      github_actions_environment_variable.release["staging:GCP_STATE_BUCKET"].value == "immune-routes-tfstate-11111111111" &&
      github_actions_environment_variable.release["staging:GCP_DEPLOY_SERVICE_ACCOUNT"].value == "immune-routes-deploy@immune-routes-staging-abcde.iam.gserviceaccount.com" &&
      github_actions_environment_variable.release["production:GCP_WORKLOAD_IDENTITY_PROVIDER"].value == "projects/222222222222/locations/global/workloadIdentityPools/immune-routes-github/providers/production" &&
      github_actions_environment_variable.release["staging:GCP_PUBLIC_HOST"].value == "staging.immuneroutes.org" &&
      github_actions_environment_variable.release["production:GCP_PUBLIC_HOST"].value == "www.immuneroutes.org" &&
      github_actions_environment_variable.release["staging:GCP_AUTH_SECRET_VERSION"].value == "11" &&
      github_actions_environment_variable.release["production:GCP_DATABASE_SECRET_VERSION"].value == "22" &&
      github_actions_environment_variable.release["production:GCP_GOOGLE_OAUTH_SECRET_VERSION"].value == "23"
    )
    error_message = "Publish exactly nine non-secret environment variables per target with their own version pins."
  }
}

run "reject_oversize_project_id" {
  command = plan
  variables {
    projects = merge(var.projects, {
      production = merge(var.projects.production, { project_id = "immune-routes-production-abcdef" })
    })
  }
  expect_failures = [var.projects]
}
