# Before paid users

Keep development fast during the showcase. Before accepting payment, record who verified each outcome, when and against which release in the private operator log. Remove a row in the PR that closes it and update the underlying runbook. Do not put customer information, account identifiers, provider screenshots or private evidence here.

## Public preview follow-up

These checks apply to the free service too. The public pages are a preview. Placeholders do not fulfil disclosure duties. Resolve identity, privacy and consent gaps before relying on public sign-up or analytics.

| Work | Completion evidence |
| --- | --- |
| Identify the operator | Replace the [contact placeholders](../apps/web/app/routes/contact.tsx) with approved public details. Verify legal name, seat, business address, telephone, registration, EIK and VAT details as applicable against [Bulgarian requirements](https://kzp.bg/bg/potrebiteli/for-traders/information-society-services). Test a monitored mailbox for support, complaints and rights requests without GitHub or an atlas login. |
| Finalise the notices | Obtain qualified Bulgarian and target-market review of the actual pages and sign-up flow. Check privacy and terms links from the public homepage, mobile, sign-up and Google OAuth configuration. Date and archive versions. Review age, parental consent and school use before offering accounts or analytics to children. |
| Verify privacy operations | Maintain a private data inventory with purposes, lawful bases, recipients, regions, retention and deletion limits including mail, logs, older Google tokens, iCloud and upgrade backups. Review processor contracts, international transfers, safeguards and access to copies. Replace pending language in [Privacy](../apps/web/app/routes/privacy.tsx). Exercise verified access, portability, correction, objection, restriction and deletion within applicable deadlines, including after restore. Rehearse breach handling and assess higher-risk processing. |
| Verify optional sharing | Inventory cookies and browser storage across sign-in, recovery and logout. Review consent wording, minimal evidence, expiry and re-consent. Verify the [PostHog settings](./observability.md#voluntary-usage-sharing), retention and US transfer basis. Evaluate EU hosting. Test no collection before consent, withdrawal across tabs, browser signals and blocked storage. Inspect platform logs separately for IPs and topic URLs. Never infer health status from study activity. |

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
| Verify production promotion | A passing staging check does not establish that production serves the reviewed content. | Confirm the [release checks](./release.md#failed-checks) pass for the promoted revision, including authenticated readiness and the public browser check. Verify the live revision and open an evidence link as a guest. |
| Review release dependencies | Prerelease data tooling and vendor advisories require deliberate decisions. | Review available stable Drizzle and Neon provider releases with migration, grant and recovery tests. Keep pin exceptions and mitigations time-limited. For urgent fixes inside a cooldown, record source verification, scope, expiry and retest evidence privately. Keep general policy intact. |

## Customer commitments

| Work | Completion evidence |
| --- | --- |
| Publish sign-in and support | Confirm the production Google OAuth audience, scopes, consent screen, support contact and verified domain. Demonstrate sign-in, password recovery, a real-device passkey and controlled mail delivery. Check capacity and sender reports before enabling public enrollment. |
| Content and distribution | Confirm rights and attribution separately for code, artwork, fonts and text. Publish attribution and reuse terms including classroom and institutional rights. Reassess intended use before introducing clinical features. Recheck deployment protection availability before any visibility change. |
| Scientific review | Have a qualified immunologist check the [evidence index](https://www.immuneroutes.org/evidence) against the cited passages, rendered diagrams and quiz explanations for the release. Record reviewer qualifications, date, revision, AI assistance, scope, limits and resolutions under the [review policy](../packages/knowledge-base/README.md). Verify source links, publish a correction history and keep the pending-review notice until the review is complete. Confirm the index remains public when adding paid access. |
| Accessibility | Assess EU and Bulgarian accessibility requirements and any microenterprise exemption. Publish tested capabilities, barriers and a feedback route. Repeat the [screen reader assessment](./accessibility.md) on the release candidate with people who use VoiceOver and NVDA. Verify keyboard access, reduced motion and diagram alternatives. Complete sign-in, recovery, hosted checkout, error correction, withdrawal and cancellation with test accounts. Fix and retest blockers before taking payment. |
| Payments and access | Choose hosted checkout. Review CSP and payment permissions for the actual flow. Separate test and live credentials. Verify signatures against bounded original webhook bytes, deduplicate provider events durably, and change server-side entitlements transactionally. Test duplicate, reordered, missing and delayed events, cancellations, refunds and reconciliation after restore. Demonstrate detection and repair of a paid account missing access even when checkout and webhook HTTP responses both succeeded. |

## Consumer subscriptions

| Work | Completion evidence |
| --- | --- |
| Choose seller and markets | Decide who is merchant of record and who invoices and refunds. Have a Bulgarian accountant verify VAT registration, EU OSS, location evidence, institutional sales, invoicing, fiscal receipts and [NRA reporting](https://nra.bg/wps/wcm/connect/nra.bg25863/agency/site/fiskalni-ustroystva-supto-i-e-magazini/targoviya-v-internet-i-e-magazini/Iziskvania-kum-e-turgovciete/Iziskvania-kum-e-turgovciete) before sales. Review language, renewal and termination rules by market. |
| Publish billing terms | Provide Bulgarian contract information for Bulgarian consumers. Review [Consumer Protection Act](https://www.damtn.government.bg/wp-content/uploads/zakoni/zakon-za-zaschita-na-potrebitelite.pdf) Arts 47–57, 147а–б and 181н. Publish pricing, access, compatibility, updates, tax-inclusive totals, currency, billing interval, trial conversion, renewal, minimum term, cancellation, refunds and statutory remedies. Explain complaints and link applicable dispute bodies. Update privacy and storage disclosures for payments. |
| Verify checkout | Test each hosted screen, payment methods, restrictions, order correction, saving terms and unambiguous payment button beside the key commitments. Verify electronic signature, terms delivery, version evidence and change notices. Confirm contract and withdrawal instructions by durable email before access starts. Separate early-start requests and acknowledgments from analytics and marketing. Review the [provider checklist](https://docs.stripe.com/get-started/checklist/website) if using Stripe. |
| Exercise withdrawal | Confirm service classification and any exceptions. Provide the model form and visible online withdrawal throughout the applicable period (normally 14 days). Test Art 52а identification, separate confirmation and timestamped receipt by the end of the working day. Accept other clear notices. Verify timely refunds including the 14-day deadline. Test withdrawal separately from stopping renewal and deleting an account. |
| Exercise cancellation | Test self-service cancellation, local button and reminder rules, access end date, receipts, failed billing and no charges after termination. Honour conformity rights for digital services, assess free contracts involving personal data and rehearse complaints and escalation. |

## Institutions and expansion

| Work | Completion evidence |
| --- | --- |
| Institutional sales | Before a pilot, agree licence, seats, teaching rights, admin reporting, support, invoices, security, incident notice, renewal, exit and deletion. Publish a security summary and subprocessor locations. Determine controller roles per purpose and sign an Article 28 agreement where needed. Test roster isolation, learner privacy and seat removal. |
| Additional markets | Check privacy obligations for existing visitors. Before targeting the UK, Switzerland or the US, review local rules separately. For the US include recurring billing, state privacy and health inferences, children, education records and sales tax. |

Pricing assumptions checked in December 2026. Recalculate for the actual regions, billing account and expected volume before committing to a provider.

## After paid launch

Keep these recurring accessibility checks here. Record the date, release, owner and outcome in the private operator log.

| When | Follow-up |
| --- | --- |
| Each change to lessons, diagrams, authentication or billing | Repeat affected [screen reader tasks](./accessibility.md), including third-party screens. Check that the diagram's text route still conveys the relationship, evidence and limits. Add a regression test for any new barrier. |
| Each accessibility report | Acknowledge it through the monitored support channel. Track the affected task, browser, reader, workaround and owner. Prioritise blocked learning or account access, then verify the fix with the reporter if they agree. Keep identifying details out of Git. |
| Each quarter and after major platform updates | Repeat the desktop checks, sample iOS VoiceOver and Android TalkBack on physical devices, and refresh the published accessibility information. Include new scientific content and revisit comprehension with blind and low-vision learners. |
