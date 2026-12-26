# Operator runbook

Use a trusted device and reviewed checkout. Privately record UTC times, environment, last good digest, serving revision and symptoms. Pause deployments without interrupting an active apply. Keep credentials, identifiers, logs, callback URLs and Terraform output private.

## Triage

For a single affected request, follow the [request ID and release lookup](./observability.md#trace-a-request). Check the response class and revision before interpreting a latency spike.

Repeat from a second network for routing problems. Hosted readiness can wake the database. Run [Availability](https://github.com/maieutiquer/immune-routes/actions/workflows/availability.yml) from main to check it. A direct anonymous request to `/readyz` now returns 403. For production, change the host to `www.immuneroutes.org`.

```bash
host=staging.immuneroutes.org
curl --silent --show-error --max-time 25 --output /dev/null \
  --write-out "health %{response_code}\\n" "https://$host/health"
node scripts/check-security.mjs --public
```

| Symptom | Investigate | Confirm recovery |
| --- | --- | --- |
| TLS fails or health is unavailable | Compare with the Cloud Run URL. If only the public host fails, inspect domain mapping, TLS and DNSSEC. On the operator Mac, `bash scripts/porkbun-plan.sh` checks DNS with read-only credentials. Exit 2 means differences. If both hosts fail, inspect revision startup, traffic and service errors. | Verify HTTPS, expected revision where supported, both probes returning 200 and a working atlas step change on the public host. |
| Errors begin after promotion | Compare actual traffic with the last successful [Deploy](https://github.com/maieutiquer/immune-routes/actions/workflows/deploy.yml). Confirm schema and pinned secrets still support the previous app. For an application regression, dispatch Deploy with the current main SHA, affected environment and its previously verified rollback digest. | Confirm traffic and the original failing operation. A rollback keeps the current database and configuration. |
| Health passes, readiness fails | For 403, check GitHub OIDC availability, signing keys, repository and workflow claims. For 503, inspect Neon project status, usage, connection limits and the deployed database secret version. Check auth and OAuth configuration too. Compare journal and grants with the release. Never provision over the source database or give the app owner access. | Retry readiness after its short success cache expires. Confirm sign-in and saved-place retrieval with a designated test account. |
| Codes fail to arrive | Distinguish `auth_budget_exhausted` from `email_delivery_error`. Check the app budget, Resend quota, suppression and delivery status, sending domain and sender configuration. Check DNS results before changing keys. | Send one controlled message to the operator. Verify the sender, inbox authentication results and successful code use. |
| Missing backup | Run `pnpm run check:security --mac` on the backup Mac. Inspect each job's last exit, private `schedule.log`, Docker, disk space, the 64 MiB export limit and iCloud conflicts. A stopped Mac cannot send its own overdue warning. | Confirm a fresh daily archive and matching upload receipt for each environment. Verify the downloaded copy offline. Preserve conflicting copies for investigation. |

## Rotate credentials

For suspected exposure, revoke compromised credentials and affected sessions from a clean device, even if service is interrupted. Preserve audit evidence and investigate access logs. Never restore an exposed credential.

Rehearse planned changes in staging with separate credentials. Record existing pins privately. Add a [Secret Manager version](https://docs.cloud.google.com/secret-manager/docs/rotation-recommendations) outside Terraform. Update only its numeric pin in the matching [GitHub Terraform project entry](../infrastructure/terraform/github/environments.tf), review and apply the plan, then run Deploy. Confirm the serving revision uses the new pin. When possible, keep a safe fallback through verification. Check all consumers, including retained rollback revisions, before disabling obsolete versions and revoking the old credential at its issuer.

| Pin | Change and verify |
| --- | --- |
| `auth_secret_version` | [Hosted auth](../apps/web/app/auth.server.ts) reads one JSON bundle. For a Resend rotation, replace only `resendKey` with a domain-restricted sending key and preserve `from` and `secret`. For signing-key rotation, preserve both mail fields. After signing-key changes, expect reauthentication and new rate-limit keys. Test rejection of old sessions and successful fresh sign-in and passkey use. |
| `google_oauth_secret_version` | Replace the matching web client credentials. Verify the exact environment's HTTPS callback ending in `/api/auth/callback/google`. Complete a fresh Google sign-in with an authorized tester before retiring the previous secret when overlap is available. |
| `database_secret_version` | Coordinate a maintenance window. The runtime requires one fixed login per environment. Changing its password can break new connections on older revisions. Update the restricted role and pooled URL together, preserving TLS verification and channel binding. Check a fresh connection, readiness and an account read. Restore a matching credential pair if a planned rotation fails. |

## Lost device and recovery rehearsal

1. Recover the password manager and provider MFA using separately held recovery methods. Revoke access from a lost device, review GitHub, cloud, registrar, database, mail and iCloud sessions, and inventory local tokens, SSH keys, backup reader credentials and decryption identities. If an identity was exposed, treat accessible historical archives as potentially disclosed. Protect old identities needed for recovery separately from new exports.
2. On another trusted device, start a timer. Retrieve an encrypted archive independently and its identity separately. Use the matching release's tools, pinned PostgreSQL image and empty schema template. For an offline drill, the [verify mode](../scripts/recovery/README.md) needs `backup.sh`, `age`, `postgres.image`, `template.dump` and the environment's private `identity.txt` under the recovery root. It needs no live database reader. Never run provisioning to test decryption.
3. Exercise the [replacement procedure](../scripts/recovery/README.md#recover-to-a-replacement-database) on an isolated fresh target. Follow [reconciliation](../scripts/recovery/README.md#reconcile-any-restore) for both full and selective restores, including post-snapshot deletions and credential revocations. [Switch the backup reader](../scripts/recovery/README.md#switch-the-backup-source) and verify a fresh upload before resuming account traffic.
4. Privately record the archive date, newest recovered write, time to usable service and access gaps. Compare with agreed loss and downtime limits. Time offline verification separately from service recovery.

## Keep infrastructure recoverable

Isolate bootstrap, GitHub, Neon and DNS state, inputs and saved plans from development agents. Git ignore rules cannot restrict local reads. The [DNS plan helper](../scripts/porkbun-plan.sh) expects its files under the Terraform root, so use an isolated operator checkout with separate access controls. Keep encrypted, versioned off-device copies of state and inputs, including each workspace, with separate recovery keys. The [service state buckets](../infrastructure/terraform/bootstrap/storage.tf) grant the deployer object administration and are unsuitable for these operator backups.

Before relocating or restoring [Terraform state](https://developer.hashicorp.com/terraform/language/manage-sensitive-data), pause writers and preserve a verified copy. Work one root and workspace at a time. Confirm backend, account, project, resource identities, lineage and serial against private records. Require an empty authenticated plan or reconcile explained drift separately before resuming changes. Mock plans cannot establish live recovery.
