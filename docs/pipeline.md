# CI and production releases

[CI](../.github/workflows/ci.yml) runs on pull requests and pushes to `main`. A newer commit cancels superseded checks on the same pull request. CI has read-only repository access and needs no Google credentials or state bucket.

## First push

Push the files to `main` with GitHub Actions enabled. Check **Actions → CI** for the three jobs below. To rerun them without a commit, use **Actions → CI → Run workflow** on the default branch. The first push neither publishes an image nor changes cloud resources. [Deploy](../.github/workflows/deploy.yml) requires a separate manual release after cloud setup.

## What CI checks

| Required check | What it runs |
| --- | --- |
| Application | Run actionlint against both workflows, install Node from [`.node-version`](../.node-version) and npm 11.12.1, run `npm ci`, `npm audit --audit-level=high`, `npm run check` for formatting, lint, types, unit tests and builds, then `npm run test:e2e` with desktop and mobile Chromium |
| Terraform | Terraform 1.17.3 and `npm run check:infra` for recursive formatting, backend-disabled initialization, validation and mock tests of both roots |
| Container | `npm run test:container` builds an amd64 image and checks the health endpoint, server-rendered page, SVG, accepted quiz request and rejected foreign origin behind a simulated HTTPS proxy |

Protect `main` and require these three checks before merging. Review changes to workflows, the Dockerfile, scripts, dependencies and Terraform as production code. Keep Actions pinned to full commit SHAs.

[Dependabot](../.github/dependabot.yml) groups routine version updates for npm workspaces, GitHub Actions, Docker and both Terraform roots into one weekly PR. GitHub handles [security updates](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependabot-security-updates#about-grouped-security-updates) separately. Review the combined changes and wait for CI before merging.

To reproduce the checks locally with actionlint, Docker and Terraform installed, run the following from the repository root. Ubuntu runners also install Chromium system libraries with [Playwright's `--with-deps` flag](https://playwright.dev/docs/ci).

```sh
actionlint .github/workflows/*.yml
npm ci
npm audit --audit-level=high
npm run check
npx playwright install chromium
npm run test:e2e
npm run check:infra
npm run test:container
```

## Configure production once

1. Follow the [hosting guide](../HOSTING.md) to apply the [bootstrap root](../infrastructure/terraform/bootstrap) with the GitHub repository and owner IDs. Keep this administrator task separate from the release job.
2. Open **Settings → Environments** on GitHub and create `production`. Restrict deployments to the `main` branch. Require a trusted reviewer and prevent self-review if supported. Disable administrator bypass when a second approval is required.
3. Add these six **environment variables** from the bootstrap outputs. For example, run `terraform -chdir=infrastructure/terraform/bootstrap output -raw public_host` from the repository root. Use the same variable names only at the environment level. No Google key or GitHub personal access token is needed.

| GitHub variable | Terraform output |
| --- | --- |
| `GCP_PROJECT_ID` | `project_id` |
| `GCP_REGION` | `region` |
| `GCP_PUBLIC_HOST` | `public_host`, hostname only, without scheme or path |
| `GCP_STATE_BUCKET` | `state_bucket`, bucket name only |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | `workload_identity_provider`, full provider resource name |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | `deploy_service_account`, service account email |

**GitHub plan limits.** GitHub Free supports environments in public repositories. Private repositories need GitHub Pro, Team or Enterprise for environments. Required reviewers on private repositories need Enterprise. A manual dispatch confirms the operator's intent. Only environment protection adds an independent approval. If your plan lacks environments, use CI with the [operator deployment path](../HOSTING.md#operator-deployment-without-github-environments). See [GitHub environment availability](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).

## Release a reviewed commit

1. Check that CI passed on the current `main` commit. Copy its full Git object ID.
2. Select **Actions → Deploy → Run workflow**, choose `main`, paste the SHA into `approved_sha` and leave `rollback_digest` blank. If `main` advanced, review the new commit before retrying.
3. Deploy reruns the application and Terraform checks on that commit. Review the run summary and approve the pending `production` deployment when prompted. This approval covers the commit and its infrastructure changes. The credentialed plan is created after approval.
4. The release builds one image with the actual public hostname and tests it locally on the runner. Immediately before Google authentication, it verifies that the approved commit still matches the tip of `main`. It pushes that same image to Artifact Registry. Terraform applies the saved production plan against the GCS `production` prefix using the immutable image digest. The workflow rejects deletions, replacements and a mismatched public hostname.
5. Verify the final public smoke test passed and record the successful run's digest. After the first successful creation, reapply bootstrap with `first_deploy=false` to remove the temporary creation and public access permissions.

Only the release job requests a [GitHub OIDC token for Google Cloud](https://github.com/google-github-actions/auth). The provider checks the repository ID, owner ID, event, workflow path, branch and environment. The job uses a short-lived access token, cleans temporary Docker and Terraform files, and uploads no plans or credentials. Production releases are serialized.

## Roll back an image

A failed public smoke test can mean the new revision is **already serving traffic**. Check the release log. For an application regression, select the last successful run for the same project and hostname and copy the `sha256:` digest with all 64 hex digits. Dispatch **Deploy** again with the reviewed current `main` SHA and that digest in `rollback_digest`.

The job pulls the previous image from this project's fixed repository, tests it and reapplies the current production configuration with that image. Verify the public smoke test and URL. This restores application code only. To reverse an infrastructure change, review and merge a corrective change to Terraform. Bootstrap retains the three latest image versions and allows cleanup of older versions after seven days. If the digest has expired, revert the application change through a PR and release the new commit.
