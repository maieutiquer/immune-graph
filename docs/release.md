# Release verification and recovery

[Deploy](../.github/workflows/deploy.yml) normally runs on each new main commit. Before approving production, match the workflow commit and image digest to the signed build, confirm the staging public check and Chrome navigation passed, and check the migration tip against the target database. Review changes to permissions, secret references and schema with the previous serving revision in mind.

Staging holds the environment lock through its public browser check. Chrome runs on a separate read-only runner without cloud or account credentials. A fresh publisher checks the original artifact, its digest and the current main commit before marking it eligible for rollback. Browser or publisher failure leaves staging live but blocks production and the new rollback tag.

## First service creation

A normal deployment refuses to create a missing service. Investigate missing state or an unexpected project first. For a genuinely new service, grant temporary creation access and dispatch Deploy on main with the current full commit ID and the intended `bootstrap_environment`. Leave rollback inputs empty or at their defaults. Production bootstrap still requires verified staging and production approval.

Bootstrap tests the provider URL and stops. It publishes no verified tag for the new service. Staging bootstrap cannot advance to production. Complete the domain mapping, verify the certificate and target service, remove temporary creation and IAM permissions, then dispatch a normal Deploy. Confirm the public hostname serves the expected revision.

## Schema and rollback compatibility

Compare the migration tip in the run summary with the private journal before a release. The summary describes the source tree. CI has no owner credentials and cannot establish which migrations have run. Before applying pending migrations, verify a current encrypted export and successful restore drill. Keep owner credentials on the trusted operator machine. Pipe the direct owner URL on standard input to `pnpm run db:migrate staging` or `pnpm run db:migrate production`. Apply additive migrations first and confirm the previous revision is still ready. Defer column removal until all retained rollback candidates are compatible.

Record the last good digest, serving revision, schema tip and pinned secret versions privately for each environment. Preserve the previous working credentials through the rollback window when safe. A rollback uses today's Terraform configuration and schema.

## Failed checks

Freeze merges to main and other Deploy dispatches before requesting a rollback. Keep the freeze in place until recovery is verified. A newer deployment can displace a queued rollback, and a new main commit invalidates the release checks. Check for a superseded deployment waiting for approval. Reject or cancel that waiting run after confirming that no apply is active. Never interrupt Terraform to free the lock.

- **Before switching traffic**, inspect the failed plan or candidate probe. Ordinary traffic should still reach the recorded serving revision. Confirm this in Cloud Run. A failed preview can leave the latest revision different from the one serving traffic.
- **After switching traffic**, inspect the actual traffic distribution and compare `/health` on the provider URL and public hostname with the revision in the summary. Check `/readyz` and the public certificate. An outage in the database, DNS or TLS may affect both versions. The workflow fails without blindly switching back.
- **For an application regression**, dispatch Deploy on the current main commit with `rollback_environment` and a compatible, previously verified `rollback_digest` from that environment. Keep bootstrap disabled. The fallback image verified in both environments by [run 51823099452](https://github.com/maieutiquer/immune-routes/actions/runs/51823099452) lacks a revision marker. Only that digest on the rollback path accepts an absent marker. Confirm the serving revision in Cloud Run separately for this case.
- **If the registry or scanner is unavailable**, the operator can direct traffic to the recorded healthy revision in Cloud Run after checking compatibility. Freeze deployments first and ensure no apply is active. Verify both URLs, readiness and atlas navigation. Review the resulting state drift against the intended recovery change. Reconcile only the reviewed change with a Terraform refresh-only plan and apply before resuming Deploy. Never disable the drift check.

Rehearse with two distinct staging digests and disposable data. Verify the revision and retained rows after each switch, including the return to the first digest. Record elapsed time and any recovery gaps privately.

## Retire a failed preview

The release attempts to remove its own preview tag while keeping the previous revision pinned at 100%. Confirm the cleanup summary and check that no public preview URL remains.

On interruption, a stale commit or an ambiguous plan, check the tag against the run ID and attempt. Inspect the revisions, image, live traffic and Terraform state under the deployment freeze. If only that tag needs removal, plan with the failed candidate's existing template and `preview = { serving = "<original-serving-revision>" }` without a tag. Review and apply only a plan that removes the expected tag and keeps the original revision pinned at 100%. Omitting `preview` altogether sends traffic to latest. Stop if anything else changed.
