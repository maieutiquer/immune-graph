# Run Immune Graph on Google Cloud

The app is one public, stateless [Cloud Run service](https://docs.cloud.google.com/run/docs/overview). It serves the React Router frontend, renders shared links, loads the scientific catalog and handles the quiz. The only persisted infrastructure data is deployment metadata, Terraform state, logs and images. No database or separate API is needed.

```mermaid
flowchart LR
    A[Reviewed commit] --> B[Build and test Linux image]
    B --> C[Artifact Registry]
    C -->|Image digest| D[Terraform production]
    D --> E[Cloud Run]
    D <-->|Locked state| F[Private Cloud Storage bucket]
    G[Browser] -->|HTTPS| E
    E --> H[Cloud Logging and Monitoring]
```

## Verify locally without a Google account

Use Node 24.11+, npm 11.12.1 or a newer 11.x, Docker with Linux amd64 support and [Terraform 1.17.3](https://developer.hashicorp.com/terraform/install) on PATH. Only live deployment needs the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install). From the repository root run

```sh
npm ci
npm run check
npx playwright install chromium
npm run test:container -- --browser
npm run check:infra
```

The [container test](./scripts/test-container.mjs) builds the root [Dockerfile](./Dockerfile). It runs the non-root image read-only with no Linux capabilities, uses an injected port and checks an HTTPS proxy origin. The browser flag runs the desktop and mobile suites against that image. The test stops its own container. The infrastructure check uses isolated Terraform metadata, pinned providers and mock plans. It does not read remote state or apply changes.

To browse that image locally, run `docker run --rm --platform linux/amd64 -p 127.0.0.1:8080:8080 immune-graph:local-amd64` and open [localhost:8080](http://127.0.0.1:8080). The test image allows the synthetic host `atlas.example.org`. Build a fresh image for a real deployment.

## Before the first public release

**Billing is required.** Select an existing dedicated project and check its billing account, applicable free allowances and organization policies. [Cloud Run pricing](https://cloud.google.com/run/pricing) aggregates allowances across a billing account. This setup can incur charges even at low traffic.

- The default region is `europe-west4` (Netherlands). The service uses request-based billing, 1 vCPU, 512 MiB, concurrency 40, minimum zero and maximum two instances. Expect cold starts. Google documents the 1 GiB outbound internet allowance for North America. Budget separately for European traffic.
- [Artifact Registry](https://cloud.google.com/artifact-registry/pricing) includes 0.5 GiB-month per billing account. Old images expire after seven days except the latest three versions. [Cloud Storage](https://cloud.google.com/storage/pricing) in this region, logs and CI minutes can also accrue costs. Image builds run locally or on GitHub runners.
- Supply `billing_account` for the optional monthly project budget of five billing-currency units. It alerts at 20% and 100%. For additional protection, review [Cloud Run spend caps](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps). They use gross estimated costs, apply per service and allow overages during enforcement delays.
- Review the educational prototype and scientific status before publishing. The service is publicly accessible to anyone with its URL. Keep secrets and personal information out of URLs, logs, images and Terraform inputs.

Follow the [Terraform bootstrap guide](./infrastructure/terraform/README.md) to create the registry, runtime identity, dashboard and private state bucket. The operator owns bootstrap state locally and must back it up separately. Choose a release method **before** applying bootstrap.

### GitHub Actions

Use `github_enabled = true` and `first_deploy = true` on a new service. Follow the [pipeline guide](./docs/pipeline.md) for environment protection, variables from bootstrap, manual dispatch, checks and rollback. Pull requests never authenticate to Google Cloud. After first creation, reapply bootstrap with `first_deploy = false` to revoke the temporary creation and policy grant.

### Operator deployment without GitHub environments

For a private repository on GitHub Free, or a local project, set `github_enabled = false` and `first_deploy = false`. Omit all GitHub inputs. Complete the administrator bootstrap first. No CI identity is created. Use a trusted operator with permission to push the image, manage this service and its public access, use the runtime service account and access production state.

From the repository root use a Bash shell with Google CLI and Application Default Credentials authenticated for the same project. Check every output before continuing. These steps **upload an image and prepare a billable deployment**. [Configuring the credential helper](https://docs.cloud.google.com/artifact-registry/docs/docker/authentication) updates Docker’s local authentication settings for this registry.

```bash
set -euo pipefail
boot=infrastructure/terraform/bootstrap
prod=infrastructure/terraform/production
project=$(terraform -chdir="$boot" output -raw project_id)
region=$(terraform -chdir="$boot" output -raw region)
bucket=$(terraform -chdir="$boot" output -raw state_bucket)
repo=$(terraform -chdir="$boot" output -raw image_repository)
host=$(terraform -chdir="$boot" output -raw public_host)
image="$repo:manual-$(date -u +%Y%m%d%H%M%S)"
npm run check
IMAGE="$image" PUBLIC_HOST="$host" npm run test:container -- --browser
gcloud auth configure-docker "$region-docker.pkg.dev"
push_log=$(docker push "$image")
digest=$(awk '$2 == "digest:" {print $3}' <<< "$push_log")
[[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1
echo "$repo@$digest"
terraform -chdir="$prod" init -lockfile=readonly -backend-config="bucket=$bucket" -backend-config=prefix=production
terraform -chdir="$prod" plan -out=release.tfplan -var="project_id=$project" -var="region=$region" -var="image=$repo@$digest"
```

Inspect the plan for the expected project, region, hostname, digest and scope. Stop on any unplanned changes or deletions. To publish the reviewed plan, continue in the same shell.

```bash
terraform -chdir="$prod" apply release.tfplan
url=$(terraform -chdir="$prod" output -raw service_url)
npm run smoke -- "$url"
echo "$url"
```

Save the known-good digest for rollback. Treat saved plans as sensitive. The [operator rollback and monitoring notes](./infrastructure/terraform/README.md#updates-and-rollback) cover failures and recovery. Coordinate manual and automated releases to avoid competing deployments.

## Runtime contract

[Cloud Run terminates HTTPS](https://docs.cloud.google.com/run/docs/triggering/https-request) and sends HTTP to the process listening on `0.0.0.0:$PORT`. [React Router](https://reactrouter.com/api/framework-conventions/react-router.config.ts#allowedactionorigins) checks action origins. The Docker build embeds one exact DNS hostname from Terraform's `public_host` output. Share the corresponding `service_url`. A different hostname requires a rebuild and matching smoke test. Never allow all `run.app` subdomains.

The service uses `GET /healthz` for startup. HTML is rendered with a fresh script nonce and is not cached. Hashed assets use the React Router server's static caching. Server errors produce structured JSON on stderr. Cloud Run captures platform request logs and container output. Use `npm run smoke -- https://your-service-host` to verify startup, SSR, SVGs and the quiz after a release.
