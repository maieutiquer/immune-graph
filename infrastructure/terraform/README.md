# Cloud Run deployment

An administrator manages [bootstrap](./bootstrap) from a trusted workstation. GitHub Actions manages [production](./production) with a short-lived deploy identity. The runtime has its own service account with no project roles. No service-account keys are needed.

**Manual deployment** is also supported, including for private repositories without GitHub environments. Set `github_enabled = false` and `first_deploy = false` in the bootstrap variables. Omit the repository name and IDs. This skips GitHub federation, its deploy account and all deployment grants. Follow the project and authentication steps below, skip GitHub setup, then follow the [operator deployment instructions](../../HOSTING.md). If you later enable GitHub on a service you created manually, leave `first_deploy = false`.

## Check without cloud access

Use Terraform 1.17.3. Both roots lock the Google provider for macOS ARM64 and Linux AMD64. From this directory in a clean checkout, run

```sh
terraform fmt -check -recursive
for root in bootstrap production; do
  terraform -chdir="$root" init -backend=false -input=false -lockfile=readonly
  terraform -chdir="$root" validate
  terraform -chdir="$root" test
done
```

Initialization downloads the provider. The tests plan with mocks. They cannot verify organizational policies, identity tokens, billing or live health.

## One-time setup by an administrator

1. Use an existing **dedicated** project with billing attached. The administrator needs API enablement and usage, IAM and custom role management, workload identity management, storage, repository, monitoring dashboard and Cloud Run policy permissions. Optional budget creation needs billing permissions. Confirm your organization allows [public Cloud Run services](https://docs.cloud.google.com/run/docs/authenticating/public) and GitHub federation.
2. Protect `main` and review infrastructure, build scripts and workflow changes. Configure a GitHub **production** environment limited to `main`. Require independent approvals where your plan allows. Retrieve the exact `full_name`, numeric `id` and numeric `owner.id` from the [GitHub repository API](https://docs.github.com/en/rest/repos/repos#get-a-repository).
3. From this directory, copy `bootstrap/terraform.tfvars.example` to `bootstrap/terraform.tfvars`. Replace the project ID, repository and IDs. Keep numeric IDs quoted. The default region is the Netherlands. Set the optional billing account to enable a five-unit monthly project budget in that account's currency.
4. Sign in with the intended administrator account for both the Google Cloud CLI and [Application Default Credentials](https://docs.cloud.google.com/docs/terraform/authentication). Replace the project ID below. The first two APIs let Terraform look up the project and enable the rest.

```sh
gcloud auth login
gcloud auth application-default login
gcloud services enable serviceusage.googleapis.com cloudresourcemanager.googleapis.com --project=YOUR_PROJECT_ID
terraform -chdir=bootstrap init -lockfile=readonly
terraform -chdir=bootstrap plan -out=bootstrap.tfplan
terraform -chdir=bootstrap apply bootstrap.tfplan
terraform -chdir=bootstrap output
```

Review each saved plan before applying. Back up the local bootstrap state securely outside the checkout, separately from the CI bucket. Never commit credentials, plans, overrides or state. The private versioned bucket stores only the production state and locks. CI has [object access](https://developer.hashicorp.com/terraform/language/backend/gcs) there, so it can mutate state. It cannot change bucket configuration or grant itself project or service-account permissions.

## First release

Set the following GitHub **production environment variables** from bootstrap outputs. Use plain values without Terraform's display quotes.

| Variable | Output |
| --- | --- |
| `GCP_PROJECT_ID` | `project_id` |
| `GCP_REGION` | `region` |
| `GCP_STATE_BUCKET` | `state_bucket` |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | `workload_identity_provider` |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | `deploy_service_account` |
| `GCP_PUBLIC_HOST` | `public_host` |

Run [deploy.yml](../../.github/workflows/deploy.yml) manually from `main`. Set `approved_sha` to the full Git object ID of the reviewed current tip of `main`. Leave `rollback_digest` empty. [Federation](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines) checks both numeric IDs, the branch, event, exact workflow path and production environment. Renames require a bootstrap update. Allow several minutes for IAM propagation. Use the [deterministic hostname](https://docs.cloud.google.com/run/docs/triggering/https-request) for the action origin. Check `/healthz` and submit the quiz on the `service_url` address.

**Immediately after creation**, change `first_deploy` to `false` in the local bootstrap variables. Run the bootstrap plan and apply commands again. Confirm the plan removes the project-wide Cloud Run creation and policy grant and replaces service access with read and update rights on `immune-graph` only. This step requires the service to exist. Cloud Run requires `run.services.setIamPolicy` to disable the invoker check at creation. Have an administrator investigate policy drift instead of permanently broadening CI access.

## Updates and rollback

Dispatch the same workflow from reviewed `main` for updates. Production accepts only this repository's image by full SHA-256 digest. Cloud Run injects `PORT=8080`, checks `/healthz` and sends traffic to the latest ready revision.

For a normal rollback, dispatch **Deploy** with the current reviewed `main` SHA and set `rollback_digest` to the prior successful run's recorded `sha256:…` digest. The workflow tests the previous image and applies it with current Terraform settings. This rolls back the app, while preserving infrastructure changes.

If GitHub is unavailable, an administrator can restore a prior image manually. Pause other deployments and use a trusted checkout with production access. Verify the prior digest is retained and was built with the same hostname. Export `TF_VAR_project_id` and `TF_VAR_region` with the bootstrap values, `STATE_BUCKET` with `state_bucket`, and `TF_VAR_image` with the full `image_repository@sha256:…` reference.

```sh
terraform -chdir=production init -lockfile=readonly -backend-config="bucket=$STATE_BUCKET" -backend-config=prefix=production
terraform -chdir=production plan -out=rollback.tfplan
terraform -chdir=production apply rollback.tfplan
terraform -chdir=production output -raw service_url
```

Review the plan for an image-only update. Recheck health and quiz submission. If the digest has expired, revert the source change through review and dispatch a new build. Never roll back by replacing Terraform state.

## Cost and operations

- [Cloud Run](https://cloud.google.com/run/pricing) uses request-based billing, zero minimum instances and a service maximum of two. Public requests, outgoing traffic, logs and state storage can still incur charges. The stated 1 GiB monthly internet allowance is for traffic within North America. Budget for European egress.
- [Artifact Registry](https://cloud.google.com/artifact-registry/pricing) shares a free 0.5 GiB-month across the billing account. [Cleanup](https://docs.cloud.google.com/artifact-registry/docs/repositories/cleanup-policy) expires versions older than seven days except the newest three per package. This can still exceed the free allowance. Archived state versions expire after 30 days, subject to bucket soft deletion.
- [Budget alerts](https://docs.cloud.google.com/billing/docs/how-to/budgets) use default billing recipients at 20% and 100%. Verify recipients and expect delays. They cannot stop spending. Use [built-in Cloud Run metrics](https://docs.cloud.google.com/run/docs/monitoring) for request counts, 5xx responses, latency and instance counts. Inspect request logs and startup failures in Cloud Logging.
- To retire this demo, disable deployments first. An administrator should inventory costs and retained state, then remove the dedicated project only when its contents are no longer needed. Deletion protection on the service and lifecycle guards on state and images block routine accidental Terraform removal.

### Monitor the release

Open Monitoring → Dashboards → **Immune Graph (europe-west4)**, substituting your region. The charts show requests per second by HTTP status class and p95 request latency across revisions. Google [exempts system metric ingestion and console reads](https://cloud.google.com/products/observability/pricing) from monitoring charges. Allow a few minutes after sending traffic for samples to appear. No traffic can mean an empty chart.

For server errors, use this Logs Explorer filter with the appropriate region. Inspect `httpRequest.status`, latency, timestamp and revision. Remove the status filter and inspect container logs for startup failures. Avoid putting private information in URLs or application logs.

```text
resource.type="cloud_run_revision"
resource.labels.service_name="immune-graph"
resource.labels.location="europe-west4"
httpRequest.status>=500
```

Optional error notifications may incur charges. After reviewing pricing, verify an email channel in Monitoring → Alerting. Create a metric threshold policy using the built-in Cloud Run request count for this service and region filtered to `response_code_class=5xx`. Sum across revisions and over five minutes, trigger above zero and attach the channel. No alert policy or synthetic checks are provisioned by default.
