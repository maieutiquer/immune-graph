# Initial adoption must be an import-only plan. Keep these IDs for disaster recovery.
import {
  to = github_repository.app
  id = local.repository
}
import {
  to = github_branch_default.main
  id = local.repository
}
import {
  to = github_repository_vulnerability_alerts.app
  id = local.repository
}
import {
  to = github_repository_dependabot_security_updates.app
  id = local.repository
}
import {
  to = github_actions_repository_permissions.app
  id = local.repository
}
import {
  to = github_workflow_repository_permissions.app
  id = local.repository
}
import {
  to = github_repository_ruleset.main
  id = "${local.repository}:30453795"
}
import {
  for_each = local.branch_policy_ids
  to       = github_repository_environment.deploy[each.key]
  id       = "${local.repository}:${each.key}"
}
import {
  for_each = local.branch_policy_ids
  to       = github_repository_environment_deployment_policy.main[each.key]
  id       = "${local.repository}:${each.key}:${each.value}"
}
import {
  # The migration pin was added after initial adoption. Terraform creates it.
  for_each = { for key, v in local.release_variables : key => v if v.name != "GCP_MIGRATION_SECRET_VERSION" }
  to       = github_actions_environment_variable.release[each.key]
  id       = "${local.repository}:${each.key}"
}
