# These bindings are authoritative per service. Check existing audit exemptions
# in the operator plan before adopting them.
# IAM also controls optional Service Account Credentials checks. The provider
# rejects a separate audit config for iamcredentials.googleapis.com.
resource "google_project_iam_audit_config" "access" {
  for_each = toset([
    "secretmanager.googleapis.com",
    "sts.googleapis.com",
    "iam.googleapis.com",
    "run.googleapis.com", # RunJob is a Data Access write.
  ])
  depends_on = [google_project_service.api]
  project    = var.project_id
  service    = each.value
  audit_log_config {
    log_type = "DATA_READ"
  }
  audit_log_config {
    log_type = "DATA_WRITE"
  }
  audit_log_config {
    log_type = "ADMIN_READ"
  }
}

locals {
  # IAM uses both SetIAMPolicy and SetIamPolicy. Match secret reads by
  # method suffix so API version changes cannot hide them.
  identity_method = "(?i)(SetIamPolicy|storage[.]setIamPermissions|CreateServiceAccountKey|UploadServiceAccountKey|(Create|Update|Patch|Delete|Undelete)(Role|WorkloadIdentityPool(Provider)?))$"
  secret_method   = "[.]SecretManagerService[.]AccessSecretVersion$"
  config_method   = "[.]((Add|Enable|Disable|Destroy|Undelete)SecretVersion|(Create|Update|Delete)(Sink|Exclusion))$"
  job_method      = "[.](Create|Replace|Update|Delete|Run)Job$"
  service_method  = "[.](Create|Replace|Update|Delete)Service$"
  # Credential audit entries can use bare method names.
  token_method = "(^|[.])Generate(Access|Id)Token$"
  # In manual deployments every service change should be reviewed.
  deploy_exception = var.github_enabled ? "NOT protoPayload.authenticationInfo.principalEmail = \"${google_service_account.deploy[0].email}\"" : ""
  incident_filters = {
    configuration = <<-FILTER
      (log_id("cloudaudit.googleapis.com/activity") OR log_id("cloudaudit.googleapis.com/data_access"))
      ((protoPayload.serviceName = ("secretmanager.googleapis.com" OR "logging.googleapis.com")
        AND protoPayload.methodName =~ "${local.config_method}")
       OR (protoPayload.serviceName = "run.googleapis.com"
        AND (protoPayload.methodName =~ "${local.service_method}"
          OR (protoPayload.methodName =~ "${local.job_method}"
            AND protoPayload.resourceName =~ "/jobs/immune-routes-migrate$"))
        ${local.deploy_exception}))
    FILTER
    impersonation = <<-FILTER
      log_id("cloudaudit.googleapis.com/data_access")
      protoPayload.serviceName = "iamcredentials.googleapis.com"
      protoPayload.methodName =~ "${local.token_method}"
      protoPayload.authenticationInfo.principalEmail =~ "@"
      NOT protoPayload.authenticationInfo.principalEmail =~ "[.]gserviceaccount[.]com$"
    FILTER
    identity      = <<-FILTER
      log_id("cloudaudit.googleapis.com/activity")
      protoPayload.methodName =~ "${local.identity_method}"
    FILTER
    secrets       = <<-FILTER
      log_id("cloudaudit.googleapis.com/data_access")
      protoPayload.serviceName = "secretmanager.googleapis.com"
      protoPayload.methodName =~ "${local.secret_method}"
      NOT protoPayload.authenticationInfo.principalEmail = "${google_service_account.runtime.email}"
      NOT (protoPayload.authenticationInfo.principalEmail = "immune-routes-migrate@${var.project_id}.iam.gserviceaccount.com"
        AND protoPayload.resourceName =~ "/secrets/immune-routes-migration-url/versions/[^/]+$")
      NOT (protoPayload.authenticationInfo.principalEmail = "immune-routes-recovery@${var.project_id}.iam.gserviceaccount.com"
        AND protoPayload.resourceName =~ "/secrets/immune-routes-recovery-reader/versions/[^/]+$")
    FILTER
    accounts      = <<-FILTER
      ${local.revision_filter}
      jsonPayload.event = ("auth_service_error" OR "email_delivery_error" OR "readiness_error" OR "auth_budget_exhausted" OR "auth_mail_exhausted" OR "auth_mail_reserve")
    FILTER
  }
}

resource "google_monitoring_alert_policy" "incident" {
  for_each              = nonsensitive(var.error_email != null) ? toset(keys(local.incident_filters)) : toset([])
  project               = var.project_id
  display_name          = "Immune Routes ${var.environment} review ${each.key}"
  notification_channels = google_monitoring_notification_channel.errors[*].name
  combiner              = "OR"
  conditions {
    display_name = "Review ${each.key} in the project logs"
    condition_matched_log {
      filter = trimspace(local.incident_filters[each.key])
    }
  }
  alert_strategy {
    notification_rate_limit {
      period = "900s"
    }
    auto_close = "1800s"
  }
}
