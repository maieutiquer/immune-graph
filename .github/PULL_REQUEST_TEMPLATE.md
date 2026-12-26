## Change and risk

What failed or was missing? What must remain true? Call out changes to tests, thresholds, permissions and deployment checks.

## Evidence

Link the failing case and the passing checks. List skipped or retried tests and any checks that still need live access. Keep credentials, account data and private infrastructure details out of the PR.

## Release and recovery

Link the [changelog entries](https://github.com/maieutiquer/immune-routes/blob/main/docs/release.md#commits-and-production-release-notes) or explain why this is internal. Describe migration, backup, configuration and rollout order. Can the previous version run with the new schema and settings? How would you restore service?

## Review

For sensitive changes, record the independent reviewer's provider, reviewed commit SHA, findings and resolutions. Update the record after changes. Say explicitly when no independent review has taken place.
