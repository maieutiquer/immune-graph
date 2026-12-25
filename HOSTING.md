# How Immune Graph runs

[Production](https://immuneroutes.org/) and [staging](https://staging.immuneroutes.org/) run the same application in separate Google Cloud and Neon projects. Each environment has its own hostname, database, OAuth client, sender, runtime identity and deployment identity. Configuration enters at runtime, so promotion preserves the tested image digest.

```mermaid
flowchart TD
    accTitle: Immune Graph release and runtime boundaries
    main[Merge to main] --> build[Build Linux image once]
    build --> checks[Chrome with Postgres · Trivy · signed provenance and SBOM]
    checks --> staging[Staging candidate · smoke test · switch traffic]
    staging --> gate{Production approval}
    gate -->|Same digest| prod[Production candidate · smoke test · switch traffic]
    www[www.immuneroutes.org] -->|Porkbun 301| apex[immuneroutes.org]
    apex --> prod
    prod -->|Restricted pooled login| db[(Neon PostgreSQL)]
    prod -->|Sign-in| google[Google OAuth]
    prod -->|Verification and reset| mail[Resend]
    reader[Mac recovery job] -->|Read-only export| db
    reader -->|Verified encrypted archives| drive[iCloud Drive]
```

## Security review

| What to inspect | How to verify it |
| --- | --- |
| Public routing, headers, mail DNS, signed delegation and GitHub policy | Run `node scripts/check-security.mjs --public` or inspect [Availability](https://github.com/maieutiquer/immune-graph/actions/workflows/availability.yml). The hourly probe calls [health](https://immuneroutes.org/health). The daily and manual runs also exercise [readiness](https://immuneroutes.org/readyz) and public drift checks. |
| Repository and operator controls | `pnpm run check:security` adds privileged GitHub reads for rule bypasses, Actions policy, secret names and security alerts. Add `--mac` on the backup Mac for job status, archive freshness and matching iCloud receipts. An unknown check requires investigation. |
| Infrastructure | `pnpm run check:infra` validates isolated mock plans. Use an authenticated plan for real drift. On the operator Mac, `bash scripts/porkbun-plan.sh` reads a domain-only, read-only key from the login Keychain. Exit 2 indicates differences. Review them before considering write access. |
| What shipped | Open [Deploy](https://github.com/maieutiquer/immune-graph/actions/workflows/deploy.yml) and compare the build digest, attestations, tagged candidate checks and both public smoke checks. [Rollback rehearsal](https://github.com/maieutiquer/immune-graph/actions/runs/51706811738) exercised the current staging digest without changing versions. |

Public checks cannot confirm account MFA, private IAM grants, inbox delivery, billing or recovery on a replacement computer. Verify these separately. Keep account contacts, credentials, private Terraform inputs and state out of Git.

## Deployment and access

- **GitHub.** [Rules and environments](./infrastructure/terraform/github) restrict releases to main. CodeQL uses GitHub's default setup for Actions and JavaScript/TypeScript. Secret scanning, push protection, Dependabot alerts and dependency review are enabled. Actions run with read-only defaults, an allowlist and a [dependency lock](./.github/workflows/actions.lock). First-time contributors need workflow approval. Default retention is 90 days. Recheck approval requirements for unattributed changes after ruleset edits because the provider omits that flag.
- **Release integrity.** [CI](./.github/workflows/ci.yml) scans infrastructure and a digest-pinned, non-root [distroless image](./Dockerfile). The [image scan](./scripts/scan-image.mjs) generates an SPDX bill of materials, reports all findings and blocks critical or fixable high findings. [Deploy](./.github/workflows/deploy.yml) signs and verifies provenance and the bill of materials. Each project retains a separate verified image package for rollback. The [rollback path](./.github/workflows/release.yml) checks the verification tag, digest, current scan and live smoke tests independently of a new main build.
- **Approval.** Staging is automatic. Production has a solo-owner approval gate with self-review and administrator bypass allowed. A stale release can hold its environment lock. Cancel a superseded waiting run and review the current main SHA. Never interrupt an active Terraform apply to clear a queue.
- **Google Cloud.** [Workload Identity Federation](./infrastructure/terraform/bootstrap/identity.tf) matches repository and owner IDs, main, the deployment workflow and environment. CI obtains short-lived credentials. The deployer can update the named service and act as its runtime identity. Secret Manager holds versioned database, OAuth and authentication/mail configuration. GitHub stores version numbers and project references. Each project has a separate versioned state bucket. Bootstrap, DNS, GitHub and Neon state are kept privately by the operator.
- **Default identities.** Removed the project Editor grant from the default Compute account in each project, staging first. Policy Simulator found no impacted logs for supported resources. It cannot cover all permissions. The app uses dedicated identities. The [bootstrap guard](./infrastructure/terraform/bootstrap/identity.tf) targets just that membership. The console change is live. The provider cannot import an absence, so the first subsequent bootstrap apply records this guard in state. Verify in [IAM](https://console.cloud.google.com/iam-admin/iam) after changes.
- **Cost and visibility.** [Cloud Run](./infrastructure/terraform/service/service.tf) uses request-based CPU and scales from zero to two instances per service in `us-central1`. Budget notifications at $1 and $5 per project leave spending uncapped. Each project has a [dashboard and logging exclusions](./infrastructure/terraform/bootstrap/monitoring.tf) for OAuth callback query strings. The operator selected an email channel in Error Reporting for new and reopened errors. [Incident messages](./apps/web/app/report.server.ts) use fixed text.

Two infrastructure scan findings reflect operating choices. Cloud Run probes `/health` directly, so the Dockerfile has no separate health command. The private state buckets use Google-managed encryption keys. Introducing customer-managed keys would require a separate key lifecycle and recovery plan.

## Web and mail boundaries

| Setting | Reason and ownership |
| --- | --- |
| Production origin | Keep `https://immuneroutes.org` as the application origin for cookies, passkeys, OAuth callbacks and shared links. [Porkbun forwards](./infrastructure/terraform/porkbun/forward.tf) only `www` over HTTP and HTTPS with one 301, preserving paths and queries. Undefined names have no parking destination. |
| HTTPS | [Hosted responses](./apps/web/app/response-headers.server.ts) set one year of HSTS separately on each app host. The policy omits `includeSubDomains` and [preload](https://hstspreload.org/) so future delegated hosts can be evaluated individually. [HTML](./apps/web/app/entry.server.tsx) uses a fresh script nonce and blocks framing. Account responses use private no-store and no-referrer. |
| Registrar | Auto-renewal, transfer lock, contact privacy and DNSSEC are enabled. Only this domain is opted into API access. [Terraform](./infrastructure/terraform/porkbun) tracks 18 DNS records and the forwarding rule. Porkbun owns the authoritative nameservers, forwarding ALIAS and temporary certificate validation records. Search Console depends on the ownership TXT. |
| Email authentication | The apex sends no mail and publishes `v=spf1 -all`. DMARC requests rejection at the apex and subdomains with `p=reject; sp=reject`. There is no aggregate report address. Review the apex SPF policy before using the root as an envelope sender. Check delivered headers after changing senders. |
| Resend | Production uses `auth.immuneroutes.org`, staging uses `staging-auth.immuneroutes.org`. Both are verified in Ireland, enforce TLS and have tracking unconfigured. Staging subjects carry a label. Separate domain-restricted sending keys stay in Secret Manager. The [dashboard](https://resend.com/domains) owns these private settings because [management requires full access](https://resend.com/docs/dashboard/api-keys/permissions). Daily checks verify DKIM fingerprints, return-path aliases, SPF and MX. |
| Google sign-in | The external apps are in Testing with distinct web clients and `/api/auth/callback/google` on the matching host. Only basic identity scopes are requested. [Google documents the testing exception](https://support.google.com/cloud/answer/15549945). Review publication status before launch. |

On 25 December 2026, Gmail reported SPF, DKIM and DMARC passes on one delivered account message per environment. Each DKIM signing domain matched its From domain. This was the evidence for enabling subdomain rejection. Repeat via **Show original** without publishing messages, addresses or codes.

**Porkbun state recovery.** The pinned provider's [forward importer](https://github.com/marcfrederick/terraform-provider-porkbun/blob/v1.3.3/internal/provider/url_forward_resource.go) omits the subdomain on first read. The existing rule was adopted in an isolated state copy using verified read-only API data, then refreshed and checked for zero changes. Restore the private state backup if needed. Do not recreate a live redirect just because the importer reports it missing.

**Why no preload?** Ordinary HSTS upgrades requests once a browser has seen the header over HTTPS. Preload protects the first visit too, but requires a long-term HTTPS commitment for every subdomain. Removing an entry depends on browser release cycles. The apex keeps existing host-bound sessions and Google callbacks stable. The permanent redirect gives [search engines a canonical URL](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).

## Account data and recovery

- [Better Auth](./apps/web/app/auth.server.ts) keeps session credentials in HttpOnly cookies. Hosted password flows require verification and store hashed one-time codes. Passkey management requires a recent session. Account-bound actions check the session that opened the dialog. New account writes discard unused Google tokens. These changes do not retroactively erase older backups.
- [Rate limits](./apps/web/app/auth-guard.server.ts) use shared database counters and keyed identifiers. The app bounds requests before decoding them, including streamed bodies. Limits are 1 KiB for the quiz, 8 KiB for account JSON and 64 KiB for passkey submissions. [Browser regressions](./apps/web/tests) exercise cancellation, account switching, privacy, navigation and keyboard use.
- [Neon](./infrastructure/terraform/neon) uses separate PostgreSQL 19 Free projects in Ohio, each with a six-hour restore window. The runtime connects through a TLS-verified pooler with channel binding. Owner access is reserved for provisioning and migrations. [Readiness](./apps/web/app/database-ready.server.ts) checks schema and effective grants, including update access only to the passkey counter.
- Two per-user macOS LaunchAgents use separate read-only roles. Docker must be running. Jobs export durable account data and test restoration offline against the migrated schema and restricted role. Only verified encrypted archives are mirrored to iCloud Drive. Seven daily copies per environment rotate after successful uploads. Upgrade snapshots are separate. A failed drill retains an encrypted local export for retry. The Mac requests an overdue notification after 36 hours of staleness on a failed scheduled run.
- Recovery identities are held separately from the archive folder, with copies in the operator's synced password manager. Verify recovery on a second device before depending on it. Follow the [restore drill](./scripts/recovery/README.md) after schema changes. Account deletion is manual after ownership verification. Confirm a private contact channel and review retention, privacy and scientific content before public launch.
