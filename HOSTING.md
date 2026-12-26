# How Immune Routes runs

[Production](https://www.immuneroutes.org/) and [staging](https://staging.immuneroutes.org/) run the same application in separate Google Cloud and Neon projects. Each environment has its own hostname, database, OAuth client, sender, runtime identity and deployment identity. Configuration enters at runtime, so promotion preserves the tested image digest.

```mermaid
flowchart TD
    accTitle: Immune Routes release and runtime boundaries
    main[Merge to main] --> build[Build Linux image once]
    build --> checks[Chrome with Postgres · Trivy · signed provenance and SBOM]
    checks --> migrate[Staging migration job]
    migrate --> staging[Staging candidate · smoke test · switch traffic]
    staging --> gate{Production approval}
    gate -->|Same digest| migrateProd[Production migration job]
    migrateProd --> prod[Production candidate · smoke test · switch traffic]
    apex[immuneroutes.org] -->|App 308 for shared atlas links| www[www.immuneroutes.org]
    www --> prod
    prod -->|Restricted pooled login| db[(Neon PostgreSQL)]
    prod -->|Sign-in| google[Google OAuth]
    prod -->|Verification and reset| mail[Resend]
    reader[Mac recovery job] -->|Read-only export| db
    reader -->|Verified encrypted archives| drive[iCloud Drive]
```

## Security review

The [migration job](./infrastructure/terraform/bootstrap/migration.tf) runs separately from web requests. Only its identity should read the pinned migration login. Audit exceptions pair that identity with that one secret. Cloud Run Data Access logs include job execution. Review ingestion costs and alert delivery. Review job updates and service account bindings in both projects. See [setup and rotation](./apps/web/scripts/README.md#hosted-migration-job) and [release failure handling](./docs/release.md#schema-and-rollback-compatibility).

See the [threat model](./docs/threat-model.md) for trust boundaries, tests and remaining risks.

| What to inspect | How to verify it |
| --- | --- |
| Public routing, headers, mail DNS, signed delegation and GitHub policy | Run `node scripts/check-security.mjs --public` or inspect [Availability](https://github.com/maieutiquer/immune-routes/actions/workflows/availability.yml). The hourly probe calls [health](https://www.immuneroutes.org/health). The daily and manual runs also exercise [readiness with GitHub OIDC](./apps/web/app/readiness.server.ts) and public drift checks. |
| Repository and operator controls | `pnpm run check:security` adds privileged GitHub reads for rule bypasses, Actions policy, secret names and security alerts. Add `--mac` on the backup Mac for job status, archive freshness and matching iCloud receipts. An unknown check requires investigation. |
| Infrastructure | `pnpm run check:infra` validates isolated mock plans. Use an authenticated plan for real drift. On the operator Mac, `bash scripts/porkbun-plan.sh` reads a domain-only, read-only key from the login Keychain. Exit 2 indicates differences. Review them before considering write access. |
| What shipped | Follow the [release verification and recovery guide](./docs/release.md). Open [Deploy](https://github.com/maieutiquer/immune-routes/actions/workflows/deploy.yml) and compare the build digest, attestations, tagged candidate checks and both public smoke checks. [Rollback rehearsal](https://github.com/maieutiquer/immune-routes/actions/runs/51706811738) exercised the current staging digest without changing versions. |

Public checks cannot confirm account MFA, private IAM grants, inbox delivery, billing or recovery on a replacement computer. Verify these separately. Keep account contacts, credentials, private Terraform inputs and state out of Git.

### Usage analytics configuration

Use [voluntary usage sharing](./docs/observability.md#voluntary-usage-sharing) for the atlas. On 26 December 2026 the US PostHog project was set to Free, with IP discard enabled and automatic interaction capture, heatmaps and automatic web vitals off. Session replay was declined. The Actions repository variable holds only the public ingestion token. The production CSP permits the specific US capture endpoint for configured deployments. Check these settings on provider changes and repeat the opt-in and withdrawal test. Review actual retention, consent copy and processor agreements before the paid launch.

### Operator changes on 26 December 2026

- **DNS and recovery.** Published both managed issuers and the wildcard restriction at the apex. All authoritative servers agreed. Imported the three records with read-only credentials and confirmed a clean second plan. Restored both current encrypted archives offline.
- **Access.** Restricted federation to the reusable release workflow and observed token issuance in the audit logs. Google rejected a separate audit configuration for the [Service Account Credentials API](https://docs.cloud.google.com/iam/docs/audit-logging/audit-logging-iamcreds). Keep that API enabled. IAM governs its optional permission checks and token generation is logged by default.
- **Alerts.** Confirmed delivery for identity changes, a synthetic account event and a temporary test secret in staging before applying the production configuration. Both environments passed clean follow-up plans.
- **Database.** The hosted owner could set all three [runtime timeouts](./apps/web/scripts/README.md#runtime-timeouts) but could not persist a custom parameter. Applied the built-in settings in staging and then production. Matched both journals and checked the effective limits on restricted pooled connections after turnover.
- **Cloud recovery.** Downloaded and restored the first encrypted staging export offline. The provider rejected a 26-hour lookback on the log-based metric. Verified the [replacement rule](./scripts/recovery/cloud/README.md#staged-rollout) against the live upload metric. Production cloud recovery still requires a full missed-upload drill.

### Operator changes on 25 December 2026

- **Neon and recovery.** Verified both encrypted backups before applying [two cleanup indexes](./apps/web/drizzle/20261225171448_auth_cleanup_indexes/migration.sql). Matched both migration journals to Git and checked readiness. Updated the shared [recovery tools](./scripts/recovery/README.md) and verified both archives offline again.
- **GitHub.** Applied linear history, rebase-only merges and the production owner gate without administrator bypass. Enabled private vulnerability reporting separately. A second Terraform plan was clean and `pnpm run check:security --mac` passed.
- **Cloud Monitoring.** Applied the [monitoring plan](#monitoring-rollout) in staging and reviewed the matching production plan. A temporary 404 probe opened an incident without changing app traffic. Restored `/health` through Terraform and confirmed successful checks from multiple locations.

## Infrastructure review

[Infrastructure review](./.github/workflows/infrastructure.yml) runs after Terraform changes reach main. It compares the entire push, tests changed configurations with mock plans and lists commands in the run summary. To cover several pushes, dispatch it on main with the full commit SHA before the earliest pending change. The summary describes Git changes, not live drift or past approvals.

1. Review the merged code and update the trusted operator checkout to current main. Use the existing private state and inputs. Never copy them to CI or initialize replacement state in a new checkout.
2. Run each listed `pnpm infra:review <base-sha> <target>` command separately. It checks the current main revision and plans against local state. Review the entire plan, including changes outside the diff. Keep terminal output private.
3. Press Enter to cancel or type the exact approval phrase for that target. The command rechecks main, applies only the saved plan and removes its temporary directory on completion. If main advanced, update the checkout and repeat the review. After a live change, verify the provider settings and run `pnpm run check:security`.

| Target | Local access and scope |
| --- | --- |
| `github` | Operator `GITHUB_TOKEN` and private `terraform.tfvars`. Recheck unattributed-change approvals after ruleset edits. |
| `bootstrap/staging`, `bootstrap/production` | Local Google application default credentials and matching workspace and environment tfvars. Review staging first. |
| `neon/staging`, `neon/production` | `NEON_API_KEY` and `TF_VAR_org_id` for the intended organization. Review staging first. |
| `porkbun` | Read-only DNS plan using the operator Keychain. Write access remains separate. |

Cloud Run stays in the existing Deploy workflow. Review each pending configuration even if a later push changes a different one.

## Private reports and independent review

Follow [the reporting policy](./SECURITY.md). Enable private vulnerability reporting in repository security settings and confirm **Report a vulnerability** is available to a signed-in non-maintainer. The pinned GitHub provider has no resource for this setting. The operator check verifies it separately.

For changes to authentication, migrations, recovery, workflows, IAM or secrets, give a separate reviewer the requirement, base and head commits, diff and test evidence in a read-only context. Ask which failure would still pass and which checks became weaker. Prefer a different provider when available. Resolve findings against the code, rerun affected checks and record the reviewed SHA in the [PR template](./.github/PULL_REQUEST_TEMPLATE.md). A new commit needs a new review. This record is advisory. Enforcing independent review requires a trusted reviewer identity outside the author's control.

## Deployment and access

- **GitHub.** [Rules and environments](./infrastructure/terraform/github) restrict releases to main. Main requires all three CI checks and CodeQL. Branches may lag behind main, so each release tests the combined revision before staging. CI tests the [GitHub configuration](./infrastructure/terraform/github/repository.tf) with mock plans. After merging policy changes, review and apply the GitHub Terraform plan separately from the service release. CodeQL uses GitHub's default setup for Actions and JavaScript/TypeScript. Secret scanning, push protection, Dependabot alerts and dependency review are enabled. Actions run with read-only defaults, an allowlist and a [dependency lock](./.github/workflows/actions.lock). First-time contributors need workflow approval. Default retention is 90 days. Recheck approval requirements for unattributed changes after ruleset edits because the provider omits that flag.
- **Release integrity.** [CI](./.github/workflows/ci.yml) scans infrastructure and a digest-pinned, non-root [distroless image](./Dockerfile). The [image scan](./scripts/scan-image.mjs) generates an SPDX bill of materials, reports all findings and blocks critical or fixable high findings. [Deploy](./.github/workflows/deploy.yml) signs and verifies provenance and the bill of materials. Each project retains a separate verified image package for rollback. New images also block unreviewed high findings. On 25 December 2026, [Debian](https://security-tracker.debian.org/tracker/CVE-2026-146838) listed no Trixie fix for the CP1255 conversion issue. No such conversion is configured here. Exposure through native dependencies is unconfirmed. Rebuild on a supported fix or revisit the [exact libc6 exception](./scripts/scan-report.mjs) before 25 January 2027. Rollback retains the original severity gate. The [runtime inventory](./scripts/runtime-inventory.mjs) adds the separately copied Node executable and source image digest to new inventories. CI checks the executable against that version before upload. Daily monitoring flags newer releases on the same major, including regular patches. Trivy does not scan that binary for Node advisories. The [rollback path](./.github/workflows/release.yml) checks the verification tag, digest, current scan and live smoke tests independently of a new main build.
- **Approval.** Staging is automatic. Production requires the repository owner to approve, even when the owner started the run. [Terraform](./infrastructure/terraform/github/environments.tf) disables administrator bypass. Apply this setting before attempting production promotion or rollback. The release job and public drift check reject a missing or permissive gate. Agents using the owner’s identity can still act as the owner. Keep production approval in a separate operator session and give automation only the access it needs. A stale release can hold its environment lock. Cancel a superseded waiting run and review the current main SHA. Never interrupt an active Terraform apply to clear a queue.
- **Google Cloud.** [Workload Identity Federation](./infrastructure/terraform/bootstrap/identity.tf) matches repository and owner IDs, main, the deployment workflow and environment. CI obtains short-lived credentials. The deployer can update the named service and migration job and act as their identities. Treat it as capable of schema changes. The web identity has no migration secret access. Secret Manager holds versioned database, OAuth and authentication/mail configuration. GitHub stores version numbers and project references. Each project has a separate versioned state bucket. Bootstrap, DNS, GitHub and Neon state are kept privately by the operator.
- **Default identities.** Removed the project Editor grant from the default Compute account in each project, staging first. Policy Simulator found no impacted logs for supported resources. It cannot cover all permissions. The app uses dedicated identities. The [bootstrap guard](./infrastructure/terraform/bootstrap/identity.tf) targets just that membership. The removal was verified in the console and the guard was applied in both bootstrap workspaces. Verify in [IAM](https://console.cloud.google.com/iam-admin/iam) after changes.
- **Cost and visibility.** [Cloud Run](./infrastructure/terraform/service/service.tf) uses request-based CPU and scales from zero to two instances per service in `us-central1`. Budget notifications at $1 and $5 per project leave spending uncapped. Each project has a [dashboard and logging exclusions](./infrastructure/terraform/bootstrap/monitoring.tf) for OAuth callback query strings. The operator selected an email channel in Error Reporting for new and reopened errors. [Incident messages](./apps/web/app/report.server.ts) use fixed text.

Two infrastructure scan findings reflect operating choices. Cloud Run probes `/health` directly, so the Dockerfile has no separate health command. The private state buckets use Google-managed encryption keys. Introducing customer-managed keys would require a separate key lifecycle and recovery plan.

### Monitoring rollout

Follow the [observability guide](./docs/observability.md) for dashboard signals, cost assumptions and the staging correlation drill. Deploy the application through the release workflow and review the bootstrap dashboard separately in each project. No additional runtime credentials are required.

Supply the existing region explicitly to both Terraform roots. Check the planned bucket, registry and service locations before applying. A change of region requires a separate migration.

With domain mapping and the operator email configured, [bootstrap](./infrastructure/terraform/bootstrap/alerts.tf) checks the canonical HTTPS hostname in each environment every five minutes from multiple locations. It requires a valid certificate, HTTP 200 and a JSON status of `ok`. Two failing locations for one minute trigger an incident. The service policy also alerts on five server errors in five minutes or a five-minute p95 above three seconds for ten minutes. Tune these thresholds against actual traffic. The frequent check avoids waking Postgres. Daily readiness and drift checks, including the production apex redirect, remain in [Availability](./.github/workflows/availability.yml).

Review [monitoring charges](https://cloud.google.com/stackdriver/pricing) before applying. Start in staging. Confirm successful checks from multiple locations, then temporarily point only the staging check at a missing path. Confirm incident delivery, restore `/health` through Terraform and verify recovery before applying to production. A mock plan cannot verify the metric filters against live data or confirm email delivery.

### Account and access alerts

The [bootstrap audit settings](./infrastructure/terraform/bootstrap/audit.tf) manage Data Access logging per service. Review existing audit settings, exemptions, log routing, reader permissions, retention and expected ingestion cost before applying in staging. Reconcile any existing policy first. Check the [federation audit trail](https://docs.cloud.google.com/iam/docs/audit-logging/examples-workload-identity) from token exchange through impersonation to resource access.

With the operator channel configured, separate log alerts flag identity changes, secret reads outside the app runtime, and account errors or mail pressure. Additional alerts cover secret version changes, logging sinks and exclusions, Cloud Run service changes and migration job changes or executions outside the deploy identity and token issuance by principals with a non-service-account email. Check the [service account log examples](https://docs.cloud.google.com/iam/docs/audit-logging/examples-service-accounts) when validating the latter filter. It cannot classify callers without an email. Planned changes can generate notifications. The optional backup identity is exempt from secret-read alerts only on its dedicated reader secret. All reads are still audited. Verify the principal, secret resource, time and change record privately. Avoid broad exemptions. Check the project logs for other events during the 15-minute notification limit. Automatic incident closure alone cannot prove recovery.

Before production adoption, confirm staging logs and actual notification delivery using a synthetic account event and a non-sensitive test secret. Confirm normal service reads are quiet. Repeat after changing sinks or recipients. Review production independently. Remove the alert resources if delivery is noisy while retaining the read trail.

## Public notices

The optional repository variables `PUBLIC_OPERATOR_DETAILS` (multiline identity, address, phone and registration text) and `PUBLIC_CONTACT_EMAIL` (a monitored mailbox) are public. The release plan copies them into Terraform state and the service environment. The [contact page](./apps/web/app/routes/contact.tsx) publishes them verbatim at runtime. Never use private details or secrets. Unset values show explicit preview placeholders. Verify staging before promotion and follow the [preview checklist](./docs/launch.md#public-preview-follow-up).

## Web and mail boundaries

| Setting | Reason and ownership |
| --- | --- |
| Production origin | `https://www.immuneroutes.org` has its own CNAME, host-only session cookies, exact Google callback and passkey relying party. The [apex redirect](./apps/web/app/redirect.server.ts) returns 308 for GET and HEAD requests to the atlas, evidence index and public notices so privacy choices use the same origin. Only `/` carries allowlisted atlas parameters. The evidence index preserves only a claim ID such as `C-001`. Forms, account callbacks and arbitrary query parameters are never forwarded. Cloud Run upgrades plain HTTP separately. |
| HTTPS | [Hosted responses](./apps/web/app/response-headers.server.ts) set one year of HSTS separately on each app host. The policy omits `includeSubDomains` and [preload](https://hstspreload.org/) so future delegated hosts can be evaluated individually. [HTML](./apps/web/app/entry.server.tsx) uses a fresh script nonce and blocks framing. Account responses use private no-store and no-referrer. |
| Registrar | Auto-renewal, transfer lock, contact privacy and DNSSEC are enabled. Only this domain is opted into API access. [Terraform](./infrastructure/terraform/porkbun) expects 22 DNS records. The registrar has no URL forward. Porkbun manages the authoritative nameservers and its temporary certificate validation records. Search Console depends on the ownership TXT. |
| Email authentication | The apex sends no mail and publishes `v=spf1 -all`. DMARC requests rejection at the apex and subdomains with `p=reject; sp=reject`. There is no aggregate report address. Review the apex SPF policy before using the root as an envelope sender. Check delivered headers after changing senders. |
| Resend | Production uses `auth.immuneroutes.org`, staging uses `staging-auth.immuneroutes.org`. Both are verified in Ireland, enforce TLS and have tracking unconfigured. Staging subjects carry a label. Separate domain-restricted sending keys stay in Secret Manager. The [dashboard](https://resend.com/domains) owns these private settings because [management requires full access](https://resend.com/docs/dashboard/api-keys/permissions). Daily checks verify DKIM fingerprints, return-path aliases, SPF and MX. |
| Google sign-in | The external apps are in Testing with distinct web clients and `/api/auth/callback/google` on the matching host. Only basic identity scopes are requested. [Google documents the testing exception](https://support.google.com/cloud/answer/15549945). Review publication status before launch. |

On 25 December 2026, Gmail reported SPF, DKIM and DMARC passes on one delivered account message per environment. Each DKIM signing domain matched its From domain. This was the evidence for enabling subdomain rejection. Repeat via **Show original** without publishing messages, addresses or codes.

**Hosting tradeoff.** [Direct domain mappings](./infrastructure/terraform/bootstrap/domain.tf) give each host managed TLS without a load balancer fee. Google [classifies these mappings as Preview](https://docs.cloud.google.com/run/docs/mapping-custom-domains) and warns about latency and limited TLS controls. This is a cost choice for the showcase. Before paid traffic, put a global external Application Load Balancer with a serverless NEG in front of Cloud Run, move the redirect to its URL map and review ingress and candidate probes. [Forwarding rules](https://cloud.google.com/load-balancing/pricing) alone currently start around $18 per month per project. [Firebase Hosting](https://firebase.google.com/docs/hosting/manage-cache) forwards only the `__session` cookie, which conflicts with the existing sign-in flow.

**Resource identity.** The GitHub repository ID stays fixed. Both [deployment policies](./infrastructure/terraform/bootstrap/identity.tf) also check the owner ID, exact workflow path, main branch and environment. Cloud Run, Artifact Registry, Secret Manager and the Terraform state buckets use the `immune-routes` prefix. PostgreSQL uses `immune_routes` for the application and backup roles. The backup jobs and iCloud archives live under `Immune Routes`. Use a rollback digest verified in the target project. The current production passkey relying party is `www.immuneroutes.org`.

**Why no preload?** Ordinary HSTS upgrades requests once a browser has seen the header over HTTPS. Preload protects the first visit too, but requires a long-term HTTPS commitment for every subdomain. Removing an entry depends on browser release cycles. The permanent redirect gives [search engines a canonical URL](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).

## Account data and recovery

Use the [operator runbook](./docs/operations.md) for incident triage, credential rotation, recovery rehearsals and private Terraform state. Complete the [paid launch checklist](./docs/launch.md) before accepting subscriptions.

- [Better Auth](./apps/web/app/auth.server.ts) keeps session credentials in HttpOnly cookies. Hosted password flows require verification and store hashed one-time codes. Recovery replaces an existing password and cannot add one to a Google-only account. Accepted signup, resend and recovery requests share a four-second response floor to reduce timing differences, including a three-second delivery timeout. Reset code submissions have a one-second minimum. Slow database requests can still exceed these times. Passkey management requires a recent session. Account-bound actions check the session that opened the dialog. New account writes discard unused Google tokens. These changes do not retroactively erase older backups.
- [Rate limits](./apps/web/app/auth-guard.server.ts) use shared database counters and keyed identifiers. The app bounds requests before decoding them, including streamed bodies. Mail requests share fixed network windows across signup, resend and recovery. Production allows 10 per hour and 20 per UTC day per network, staging 6 and 10. Large shared networks may hit these limits. Actual deliveries share a daily counter (75 production, 20 staging). Only resets may spend the final fifth. The transition emits `auth_mail_reserve`, and the last reservation emits `auth_mail_exhausted`. Each instance normally checks for expired data hourly on guarded requests. One request prunes up to 1,000 stale counters and 500 expired sessions, skipping locked rows. If either batch fills, the next guarded request after five seconds can prune again. Only one cleanup runs at a time per instance. Limits are 1 KiB for the quiz, 8 KiB for account JSON and 64 KiB for passkey submissions. [Browser regressions](./apps/web/tests) exercise cancellation, account switching, privacy, navigation and keyboard use.
- [Neon](./infrastructure/terraform/neon) uses separate PostgreSQL 19 Free projects in Ohio, each with a six-hour restore window. The runtime connects through a TLS-verified pooler with channel binding. The migration login owns application tables. Owner access stays with the operator for provisioning and recovery. [Readiness](./apps/web/app/database-ready.server.ts) checks schema and effective grants, including update access only to the passkey counter.
- Two per-user macOS LaunchAgents use separate read-only roles. Docker must be running. Jobs export durable account data and test restoration offline against the migrated schema and restricted role. Only verified encrypted archives are mirrored to iCloud Drive. Seven daily copies per environment rotate after successful uploads. Upgrade snapshots are separate. A failed drill retains an encrypted local export for retry. The Mac requests an overdue notification after 36 hours of staleness on a failed scheduled run.
- Recovery identities are held separately from the archive folder, with copies in the operator's synced password manager. Verify recovery on a second device before depending on it. Follow the [restore drill](./scripts/recovery/README.md) after schema changes. Account deletion is manual after ownership verification. Confirm a private contact channel and review retention, privacy and scientific content before public launch.


### Certificate policy and private reporting

For [Cloud Run mappings](https://docs.cloud.google.com/run/docs/mapping-custom-domains), authorize both managed issuers at the apex. Check all existing certificate consumers before the change. The zone uses read-only Terraform imports. Publish the three [CAA records](./infrastructure/terraform/porkbun/records.tf) together through the registrar with a TTL of 600 seconds. Record the assigned IDs in the private operator inputs. Verify the read-only plan, DNSSEC responses, TLS and renewal on both hosts. Avoid CAA alongside a CNAME. An apex policy cannot be staged on just one of these aliases. If renewal fails, restore the previous RRset and investigate the issuer before retrying.

Deploy the [reporting contact](./apps/web/app/routes/security.ts) to both environments and renew its expiry annually. Daily checks flag missing records, incorrect contact details or expiry within 14 days. Expect drift until these operator steps and both deployments are complete.
