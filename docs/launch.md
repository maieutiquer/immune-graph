# Before paid users

Keep development fast during the showcase. Before accepting payment, record who verified each outcome, when and against which release in the private operator log. Remove a row in the PR that closes it and update the underlying runbook. Do not put customer information, account identifiers, provider screenshots or private evidence here.

## Authority and change control

| Work | Why now or later | Completion evidence |
| --- | --- | --- |
| Separate development from operations | The current solo workflow shares authority. A worktree protects edits only. | A separate OS account or isolated operator device holds administrative sessions, Terraform state, reader credentials, signing identities and production approval. A development session cannot read an operator canary or approve deployment. Verify MFA, recovery codes, off-device state copies and a clean plan per workspace before retiring old copies. |
| Require independent review | The current [review process](../HOSTING.md#private-reports-and-independent-review) is advisory. | With separate authors and reviewers, require a non-author approval including the last push. A trusted check outside the PR binds the base, final head, independent reviewer and unresolved findings. Demonstrate rejection of stale evidence and document an audited emergency procedure. Test signed commits with actual contributor and bot PRs before requiring them. |
| Restrict [automatic merges](../README.md#mac-dependency-reviewer) | Current automation prioritizes iteration speed. | Use a separate, least-privileged identity and review-only default. Allow only explicitly approved low-risk patch diffs. Hold changes to auth, infrastructure, images, workflows, scripts and unexpected lockfile changes. Test that expired, review-only, policy-mismatched or stale votes cannot merge. Verify the installed copy. |
| Verify provider ownership | Project-level configuration cannot establish account recovery or organization policy. | Verify administrators, emergency contacts, organizational ownership, billing access and key restrictions. Rehearse any account or project transfer in staging first. Confirm first-deploy grants are gone. |

## Service and recovery

| Work | Why now or later | Completion evidence |
| --- | --- | --- |
| Replace [preview routing](../HOSTING.md#web-and-mail-boundaries) | [Forwarding rules](https://cloud.google.com/load-balancing/pricing) alone start around $18 per month per project at $0.025/hour. Review [Cloud Armor costs](https://cloud.google.com/armor/pricing) separately. | Rehearse a managed certificate, CAA, TLS policy, redirect preservation and serverless backend on a global external load balancer. Restrict direct ingress, rate-limit account routes and retest client address handling across every proxy. Verify candidate access, rollback, uptime and protected probes before disabling the old path. |
| Fund production database capacity | [Neon Free](https://neon.com/docs/introduction/plans) includes 100 CU-hours per project per month and limited restore history. A daily archive cannot recover intervening changes. | Select a paid plan with sufficient history, bounded compute and spend alerts. Measure connection latency, pool wait, error rate and memory under representative load. Verify the chosen region, egress, storage, registry retention, mail budget and billing recipients. Document how to shed optional work without disabling recovery. |
| Demonstrate recovery | Backup completion proves only part of the [recovery path](../scripts/recovery/README.md). | Agree loss and recovery time limits. Restore a downloaded archive on a second trusted device, measure actual times, prove the replacement becomes the backup source and test a missed upload. Reconcile deletions, revoked access, later transactions and subscription events against independent records. Rehearse a rollback across two real releases. Publish only sanitized results. |
| Exercise monitoring | Configuration alone cannot prove delivery. | Complete the [staging drill and reliability baseline](./observability.md#verify-before-promotion). Confirm receipt and recovery through two independent contact paths for public, account, mail and backup failures. Use synthetic markers to inspect all log sinks, exports, traces and notifications for personal data. Verify retention, restricted access and alerts for unusual spend. Track the deployed and rollback inventories against current advisories. |
| Review release dependencies | Prerelease data tooling and vendor advisories require deliberate decisions. | Review available stable Drizzle and Neon provider releases with migration, grant and recovery tests. Keep pin exceptions and mitigations time-limited. For urgent fixes inside a cooldown, record source verification, scope, expiry and retest evidence privately. Keep general policy intact. |

## Customer commitments

| Work | Completion evidence |
| --- | --- |
| Publish sign-in and support | Confirm the production Google OAuth audience, scopes, consent screen, support contact and verified domain. Demonstrate sign-in, password recovery, a real-device passkey and controlled mail delivery. Check capacity and sender reports before enabling public enrollment. |
| Privacy and deletion | Inventory account identifiers, vendors, regions, logs and backup lifetimes. Obtain qualified review for the actual markets and processor agreements. Publish privacy, support, retention and subscription terms. Verify authenticated export and deletion with a synthetic account including after restore. |
| Content and distribution | Confirm rights and attribution separately for code, artwork, fonts and text. Review third-party notices and the [scientific evidence process](../packages/knowledge-base/README.md). Recheck deployment protection availability before any visibility change. |
| Payments and access | Choose hosted checkout. Review CSP and payment permissions for the actual flow. Separate test and live credentials. Verify signatures against bounded original webhook bytes, deduplicate provider events durably, and change server-side entitlements transactionally. Test duplicate, reordered, missing and delayed events, cancellations, refunds and reconciliation after restore. Demonstrate detection and repair of a paid account missing access even when checkout and webhook HTTP responses both succeeded. |

Pricing assumptions checked in December 2026. Recalculate for the actual regions, billing account and expected volume before committing to a provider.
