locals {
  repository = "immune-routes"
  owner_id   = 1476049
}

# Adopt this existing public repository only. Terraform never reads GitHub secrets.
# Intentional public showcase. GitHub Free environment reviewers depend on public visibility.
#trivy:ignore:GIT-0001
resource "github_repository" "app" {
  name                   = local.repository
  description            = "Immune Routes — an interactive immunology atlas built with React Router, PostgreSQL and Cloud Run."
  homepage_url           = "https://www.immuneroutes.org/"
  visibility             = "public"
  has_issues             = true
  has_projects           = true
  has_wiki               = true
  allow_merge_commit     = false
  allow_squash_merge     = false
  allow_rebase_merge     = true
  allow_auto_merge       = true
  allow_update_branch    = true
  delete_branch_on_merge = true

  security_and_analysis {
    secret_scanning {
      status = "enabled"
    }
    secret_scanning_push_protection {
      status = "enabled"
    }
  }

  lifecycle {
    prevent_destroy = true
    postcondition {
      condition     = self.repo_id == 1510116203 && self.full_name == "maieutiquer/immune-routes"
      error_message = "The repository identity must match the one trusted by Cloud Run."
    }
  }
}

resource "github_branch_default" "main" {
  repository = github_repository.app.name
  branch     = "main"
  lifecycle {
    prevent_destroy = true
  }
}

resource "github_repository_vulnerability_alerts" "app" {
  repository = github_repository.app.name
  enabled    = true
  lifecycle {
    prevent_destroy = true
  }
}

resource "github_repository_dependabot_security_updates" "app" {
  repository = github_repository_vulnerability_alerts.app.repository
  enabled    = true
  lifecycle {
    prevent_destroy = true
  }
}

resource "github_actions_repository_permissions" "app" {
  repository           = github_repository.app.name
  enabled              = true
  allowed_actions      = "selected"
  sha_pinning_required = true

  allowed_actions_config {
    github_owned_allowed = true
    verified_allowed     = false
    patterns_allowed     = ["pnpm/setup@*", "google-github-actions/auth@*"]
  }
  lifecycle {
    prevent_destroy = true
  }
}

resource "github_workflow_repository_permissions" "app" {
  repository                       = github_repository.app.name
  default_workflow_permissions     = "read"
  can_approve_pull_request_reviews = false
  lifecycle {
    prevent_destroy = true
  }
}

resource "github_repository_ruleset" "main" {
  repository  = github_repository.app.name
  name        = "Protect main"
  target      = "branch"
  enforcement = "active"

  conditions {
    ref_name {
      include = ["refs/heads/main"]
      exclude = []
    }
  }

  rules {
    deletion                = true
    non_fast_forward        = true
    required_linear_history = true

    # Solo maintainer. Keep PRs mandatory without requiring a second person.
    # Provider 6.13 does not model require_extra_approval_for_unattributed_changes.
    pull_request {
      allowed_merge_methods             = ["rebase"]
      dismiss_stale_reviews_on_push     = true
      required_approving_review_count   = 0
      required_review_thread_resolution = true
      require_last_push_approval        = false
      require_code_owner_review         = false
    }

    required_status_checks {
      strict_required_status_checks_policy = false
      do_not_enforce_on_create             = false
      dynamic "required_check" {
        for_each = toset(["Application", "Terraform", "Image and desktop Chrome"])
        content {
          context        = required_check.value
          integration_id = 15368 # GitHub Actions
        }
      }
    }

    required_code_scanning {
      required_code_scanning_tool {
        tool                      = "CodeQL"
        alerts_threshold          = "errors"
        security_alerts_threshold = "medium_or_higher"
      }
    }
  }
  lifecycle {
    prevent_destroy = true
  }
}
