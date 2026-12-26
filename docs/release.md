# Release verification and recovery

[Deploy](../.github/workflows/deploy.yml) normally runs on each new main commit. Before approving production, match the workflow commit and image digest to the signed build, confirm the staging public check and Chrome navigation passed, and review the pending SQL against the serving source. Review changes to permissions, secret references and schema with the previous serving revision in mind.

Each normal release holds its environment lock through a public browser check. Chrome runs on a separate read-only runner without cloud or account credentials. After the staging browser passes, a fresh publisher checks the original artifact, its digest and the current main commit before marking it eligible for rollback. Browser or publisher failure leaves staging live but blocks production and the new staging rollback tag. Production retains a rollback copy after HTTP verification, before the independent browser check. A production browser failure marks the run failed without switching traffic again.

Both publishers recheck the [GitHub attestations](https://cli.github.com/manual/gh_attestation_verify) on the raw manifest. Promotion requires the current commit. Rollback recovers the original source SHA from the verified provenance certificate and requires a signed SBOM for the same source. Only GitHub-hosted runs of Deploy on main qualify. Apply the [bootstrap identity change](../infrastructure/terraform/bootstrap/identity.tf) separately in staging first. Confirm the reusable release workflow can authenticate before applying production. No change to the caller or production approval is needed.

## Commits and production release notes

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) on every new commit. Rebase merges keep each subject. The Application check examines the PR commits, excluding merge commits and existing main history. Use a lowercase type, optional scope and a short description, for example `fix(quiz): keep the answer after a failed request`. Types are `feat`, `fix`, `perf`, `revert`, `refactor`, `docs`, `style`, `test`, `build`, `ci` and `chore`. For an incompatible change, add `!` before the colon or a `BREAKING CHANGE:` footer.

Describe each visible change once per PR in a new `changes/<unique-slug>.<category>.md` file. Write one plain-text line of up to 300 characters in the reader’s language. For example, `changes/quiz-retry.fixed.md` could say “If the connection drops, you can retry the quiz without choosing your answer again.” Avoid private details and coordinate security disclosures separately.

- Choose `added`, `changed`, `deprecated`, `removed`, `fixed` or `security` following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Use `breaking` for incompatibilities and explain the action readers must take.
- CI requires an entry in a PR containing `feat`, `fix` or `perf`. For an internal change, put `Release-note: none` in a separate footer paragraph of that commit. Breaking changes always require a `.breaking.md` entry. Reviewers check that the notes cover the whole PR.
- Keep entries in Git. Edit or delete a pending entry when the underlying change is corrected or reverted before production. Editing a shipped entry republishes it. For a revert after release, add a new entry explaining the user impact. Deletions alone produce no notes.

Run these from the root after committing. The first command checks the branch against its common ancestor with main. Pass the older commit first to the second command. It groups notes by category and sorts each group by filename. Use the full serving and candidate SHAs from Deploy to reproduce the entries for any release.

```sh
pnpm run check:commits origin/main
pnpm run release:notes "$(git merge-base origin/main HEAD)" HEAD
```

During a normal production deployment, read **Proposed production release notes** in the Deploy summary before approving. The comparison starts at the source serving production during rehearsal, so it includes skipped promotions and follows rollbacks. Confirm the full diff separately, including changes with no public entry.

After production passes Chrome verification, the same run records a dated summary and a downloadable `production-notes-<sha>-<attempt>` artifact containing `release-notes.md`, the revision, image digest and comparison link. Archive it with the release record before Actions retention expires. If the upload fails after traffic switches, check the live revision and recover the notes from Git. Staging, bootstrap and emergency rollback skip this publication. No tag or public GitHub Release is created.

## First service creation

A normal deployment refuses to create a missing service. Investigate missing state or an unexpected project first. For a genuinely new service, grant temporary creation access and dispatch Deploy on main with the current full commit ID and the intended `bootstrap_environment`. Leave rollback inputs empty or at their defaults. Production bootstrap still requires verified staging and production approval.

Bootstrap tests the provider URL and stops. It publishes no verified tag for the new service. Staging bootstrap cannot advance to production. Complete the domain mapping, verify the certificate and target service, remove temporary creation and IAM permissions, then dispatch a normal Deploy. Confirm the public hostname serves the expected revision.

## Schema and rollback compatibility

Before environment approval, a read-only job looks up the serving revision and its public source SHA on `/health`. It accepts only the first-parent history of the reviewed main commit, then rehearses a database upgrade and application rollback with disposable data. The release rejects changed traffic. The rehearsal runs both sources on today’s Node runtime. It cannot verify the hosted journal, credentials or recovery time.

For an older release without a source marker, the latest successful GitHub deployment suggests a baseline. The release also requires the serving revision to be latest and verifies the suggested commit against the retained image’s attestations. If the deployment history is stale or points to a rollback workflow, dispatch Deploy with `staging_baseline` or `production_baseline` as `revision:full-source-sha` from the last verified release record. This input applies only to unmarked images and still requires the attestation match. If an interrupted preview left a different revision as latest, reconcile traffic and restore the known compatible digest through the rollback path first.

Before merging DDL, check a current verified encrypted export and restore drill for staging. Repeat for production before approval. The workflow cannot see the Mac archives. Follow the [database rollout guide](../apps/web/scripts/README.md) for role defaults, backup grants and destructive changes.

After approval, attestation verification, service drift and serving revision checks, every normal release runs [one Cloud Run job](../scripts/migrate-release.mjs) with the signed image, even on a retry or a no-op. It checks the live journal against the SQL in that image, applies pending migrations under the advisory lock and verifies the complete journal, schema and runtime privileges before committing. Deploy checks the serving revision’s readiness before preview. Bootstrap needs a provisioned database. Rollback never runs migrations.

A job failure or timeout stops promotion. Check the execution and database journal privately before retrying. An interrupted workflow may leave a running job or a committed upgrade. A later preview failure leaves the schema in place. Keep migrations compatible with the serving and rollback images and fix forward. Never edit a shipped migration or reset the journal.

Record the last good source SHA, digest, serving revision, schema tip and pinned secret versions privately for each environment. Preserve the previous working credentials through the rollback window when safe. A rollback uses today's Terraform configuration and schema.

## Failed checks

Freeze merges to main and other Deploy dispatches before requesting a rollback. Keep the freeze in place until recovery is verified. A newer deployment can displace a queued rollback, and a new main commit invalidates the release checks. Check for a superseded deployment waiting for approval. Reject or cancel that waiting run after confirming that no apply is active. Never interrupt Terraform to free the lock.

- **Before switching traffic**, inspect the failed plan or candidate probe. Ordinary traffic should still reach the recorded serving revision. Confirm this in Cloud Run. A failed preview can leave the latest revision different from the one serving traffic.
- **After switching traffic**, inspect the actual traffic distribution and compare `/health` on the provider URL and public hostname with the revision in the summary. Run Availability to check readiness and verify the public certificate. An outage in the database, DNS or TLS may affect both versions. The workflow fails without blindly switching back.
- **For an application regression**, dispatch Deploy on the current main commit with `rollback_environment` and a compatible, previously verified `rollback_digest` from that environment. Keep bootstrap disabled. The fallback image verified in both environments by [run 51823099452](https://github.com/maieutiquer/immune-routes/actions/runs/51823099452) lacks a revision marker. Only that digest on the rollback path accepts an absent marker. Confirm the serving revision in Cloud Run separately for this case.
- **If the registry, attestation service or scanner is unavailable**, the operator can direct traffic to the recorded healthy revision in Cloud Run after checking compatibility. Freeze deployments first and ensure no apply is active. Verify both URLs, readiness and atlas navigation. Review the resulting state drift against the intended recovery change. Reconcile only the reviewed change with a Terraform refresh-only plan and apply before resuming Deploy. Never disable the drift check.

Rollback smoke tests require the expected revision, readiness, security headers, a rendered document and asset reference, and the origin-checked quiz action. Current editorial text is checked only on matching builds. Verify the retained lesson and interaction manually against that release’s source.

Rehearse with two distinct staging digests and disposable data. Verify the revision and retained rows after each switch, including the return to the first digest. Record elapsed time and any recovery gaps privately.

## Retire a failed preview

The release attempts to remove its own preview tag while keeping the previous revision pinned at 100%. Confirm the cleanup summary and check that no public preview URL remains.

On interruption, a stale commit or an ambiguous plan, check the tag against the run ID and attempt. Inspect the revisions, image, live traffic and Terraform state under the deployment freeze. If only that tag needs removal, plan with the failed candidate's existing template and `preview = { serving = "<original-serving-revision>" }` without a tag. Review and apply only a plan that removes the expected tag and keeps the original revision pinned at 100%. Omitting `preview` altogether sends traffic to latest. Stop if anything else changed.
