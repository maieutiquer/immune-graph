# Publish Immune Graph on Google Cloud Run

For [maieutiquer/immune-graph](https://github.com/maieutiquer/immune-graph), set up Google Cloud once on your Mac, then publish through GitHub Actions. One public HTTPS address serves the atlas and quiz. This path needs no database, custom domain, local Docker installation or Google service-account key. Terraform creates the Cloud Run service during the first release. Skip the **Create service** button in the console.

**Can this cost $0?** Yes, within allowances. Google requires billing for this setup. A paid billing account can incur charges, including for a low-traffic demo. A public URL lets anyone generate traffic.

## 1. Create a dedicated project and check billing

1. New to Google Cloud? Click **Get started for free** on [Google Cloud Free](https://cloud.google.com/free) and verify your payment method. Eligible customers get $300 in trial credit for up to 90 days. The trial stops when credit or time runs out unless you upgrade. The [monthly Free Tier](https://docs.cloud.google.com/free/docs/free-cloud-features) continues on a paid account, which bills overages automatically.
2. Open [New project](https://console.cloud.google.com/projectcreate). Enter **Immune Graph**, select your billing account if offered, choose **No organization** for a personal project if available, then **Create**. Copy the generated **Project ID** such as `immune-graph-123456`. The display name and numeric project number are different.
3. In [Billing → My projects](https://console.cloud.google.com/billing/projects), find that ID. If billing is missing, choose **⋮ → Change billing → select account → Set account**. Copy the **Billing account ID** for the optional budget below. Use an account you administer. For managed organizations, check [public access policy](https://docs.cloud.google.com/run/docs/authenticating/public) and permission to manage IAM, APIs and budgets with your administrator.
4. For an optional extra limit, select the project in Google Cloud, then **Billing → Budgets & alerts → Create new budget → Spend cap enforcement** if available. Name it, select this project and **Cloud Run**, enter a low monthly target you can afford, then **Next → Finish**. [Spend caps](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps) can pause the service based on estimated costs before credits. Enforcement can lag and other products are billed separately.

| What to watch | Monthly allowances and choices |
| --- | --- |
| [Cloud Run](https://cloud.google.com/run/pricing) | Request-based billing includes 2 million requests, 180,000 vCPU-seconds and 360,000 GiB-seconds across a billing account at Tier 1 rates. The service scales from zero to two instances. Expect cold starts. |
| Region and bandwidth | This guide selects `us-central1` (Iowa) for eligible [state storage](https://docs.cloud.google.com/free/docs/free-cloud-features) and 1 GiB of monthly Cloud Run internet transfer **within North America**. Choose the Terraform default `europe-west4` (Netherlands) before setup if you prefer EU hosting. Budget for EU storage and internet traffic. |
| [Artifact Registry](https://cloud.google.com/artifact-registry/pricing) | The first 0.5 GiB-month is free across the billing account. Images over seven days old expire except the latest three. This can still exceed the allowance. Logs and GitHub runner usage also have limits. |

## 2. Prepare GitHub and your Mac

Use a trusted checkout of the reviewed `main` branch. Protect `main` and review workflow and infrastructure changes before merging. Pushes run [CI](./.github/workflows/ci.yml) without Google credentials. Only the manual [Deploy workflow](./.github/workflows/deploy.yml) can publish.

In [repository Settings → Environments](https://github.com/maieutiquer/immune-graph/settings/environments), click **New environment → production → Configure environment**. Under **Deployment branches and tags**, choose **Selected branches and tags → Add deployment branch or tag rule → Branch**, enter `main` and save. If someone else can review releases, add them under **Required reviewers**, enable **Prevent self-review** and save. Keep this page open.

**No GitHub environments?** For a [private repository on GitHub Free](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), skip GitHub setup, set `use_github=false` in step 3 and continue to operator deployment.

Open Terminal at the repository root (`cd ~/projects/immune-graph` if that's where you cloned it). Start a Bash shell with `bash` and use that same shell throughout. With [Homebrew](https://brew.sh) installed, install the missing tools. Skip any you already have.

```bash
brew install --cask gcloud-cli
brew install gh
brew tap hashicorp/tap
brew install hashicorp/tap/terraform
terraform version
```

Use Terraform **1.17.3** to match CI. If Homebrew gives a different version, download [1.17.3](https://releases.hashicorp.com/terraform/1.17.3/) (`darwin_arm64` on Apple silicon, `darwin_amd64` on Intel), verify the SHA-256 checksum, unzip it and put the directory containing `terraform` first on your PATH. See the [Terraform](https://developer.hashicorp.com/terraform/tutorials/aws-get-started/install-cli) and [Google CLI](https://docs.cloud.google.com/sdk/docs/downloads-homebrew) installers.

## 3. Create the infrastructure once

Edit `project` below. For a fork, change `repo` to the repository **you control**. The script reads the immutable repository and owner IDs from GitHub. Set `billing` to your billing account ID to enable email alerts at 1 and 5 billing-currency units each month. Leave it empty to skip. These alerts cannot stop charges.

[Google login](https://docs.cloud.google.com/sdk/gcloud/reference/auth/login) opens a browser and replaces any previous local Application Default Credentials used by Terraform. Select the same account as in step 1.

```bash
set -euo pipefail
project=REPLACE_WITH_PROJECT_ID
region=us-central1
billing=''
repo=maieutiquer/immune-graph
use_github=true
boot=infrastructure/terraform/bootstrap

gcloud auth login --update-adc
gcloud services enable serviceusage.googleapis.com cloudresourcemanager.googleapis.com --project="$project"
if [[ "$use_github" == true ]]; then
  gh auth status --hostname github.com || gh auth login --hostname github.com --web
  repo_id=$(gh api "repos/$repo" --jq .id)
  owner_id=$(gh api "repos/$repo" --jq .owner.id)
fi
```

Create the [local settings file](./infrastructure/terraform/bootstrap/terraform.tfvars.example) once. If it already exists, edit it and keep the original `terraform.tfstate`. Never commit settings, credentials, plans or state.

```bash
if [[ ! -e "$boot/terraform.tfvars" ]]; then
  {
    echo "project_id = \"$project\""
    echo "region = \"$region\""
    echo "github_enabled = $use_github"
    echo "first_deploy = false"
    if [[ -n "$billing" ]]; then echo "billing_account = \"$billing\""; fi
    if [[ "$use_github" == true ]]; then
      echo "github_repository = \"$repo\""
      echo "github_repository_id = \"$repo_id\""
      echo "github_owner_id = \"$owner_id\""
    fi
  } > "$boot/terraform.tfvars"
fi
cat "$boot/terraform.tfvars"
```

Check the project, region and trusted repository. For `maieutiquer/immune-graph` the repository ID is `1510116203` and owner ID is `1476049`. Make sure the file says `first_deploy = false`. Run this **only for a new service**. Type `yes` only after reviewing the plan.

```bash
terraform -chdir="$boot" init -lockfile=readonly
terraform -chdir="$boot" apply -var="first_deploy=$use_github"
```

[Bootstrap](./infrastructure/terraform/bootstrap) enables APIs and creates the private versioned production state bucket, image repository, runtime identity and monitoring dashboard. It also sets up GitHub federation if enabled. Back up `infrastructure/terraform/bootstrap/terraform.tfstate` securely outside the checkout. The first apply overrides `first_deploy=false` for GitHub only. Remove that temporary access in step 5. For `use_github=false`, skip to [operator deployment](#operator-deployment).

## 4. Connect GitHub and release

Run this block to set the six [environment variables](https://cli.github.com/manual/gh_variable_set) from Terraform. The last command prints the current `main` commit ID.

```bash
while read -r variable output; do
  value=$(terraform -chdir="$boot" output -raw "$output")
  gh variable set "$variable" --repo "$repo" --env production --body "$value"
done <<'VARS'
GCP_PROJECT_ID project_id
GCP_REGION region
GCP_PUBLIC_HOST public_host
GCP_STATE_BUCKET state_bucket
GCP_WORKLOAD_IDENTITY_PROVIDER workload_identity_provider
GCP_DEPLOY_SERVICE_ACCOUNT deploy_service_account
VARS
gh api "repos/$repo/commits/main" --jq .sha
```

To enter them manually, run `terraform -chdir="$boot" output`. In **Settings → Environments → production → Environment variables → Add environment variable**, use each left-hand name above and the corresponding right-hand output value without quotes. Use the hostname without `https://` for `GCP_PUBLIC_HOST`.

1. Check that [CI](https://github.com/maieutiquer/immune-graph/actions/workflows/ci.yml) passed for the printed commit and review it. You can also copy the full SHA from the latest commit on `main`.
2. Open [Actions → Deploy](https://github.com/maieutiquer/immune-graph/actions/workflows/deploy.yml) in your repository. Click **Run workflow**, choose `main`, paste the full SHA in `approved_sha`, leave `rollback_digest` empty and click **Run workflow**. Approve the pending deployment if configured.
3. The workflow tests the app, builds the image, exchanges GitHub identity for a short-lived Google token and publishes that exact image by digest. If `main` advances, review the new commit and dispatch again. Allow several minutes for new Google permissions to propagate.

## 5. Remove temporary access and verify

Once the first deployment finishes, check [Cloud Run → Services](https://console.cloud.google.com/run). If `immune-graph` exists, even if the public check failed, run the following without the first-run override. Confirm the plan removes the project-wide creation and service policy grant, and grants access to update only the existing service. Type `yes`. Back up the updated local state.

```bash
terraform -chdir=infrastructure/terraform/bootstrap apply
terraform -chdir=infrastructure/terraform/bootstrap output -raw service_url
```

Open the printed HTTPS address and append `/healthz` to check for `{"status":"ok"}`. Try the quiz on the main page. The build allows that [specific hostname](https://docs.cloud.google.com/run/docs/triggering/https-request) for quiz submissions. Save the successful workflow summary's image digest. For later releases repeat only the dispatch in step 4 with the new reviewed SHA.

## Operator deployment

Use this alternative after step 3 with GitHub disabled. Install Docker with Linux amd64 support, [Node.js](./.node-version) and the [pinned pnpm version](./package.json). Run from the repository root with the administrator account signed in. The Docker credential helper changes local settings for this registry. These commands upload the image and display the production plan.

```bash
set -euo pipefail
boot=infrastructure/terraform/bootstrap
prod=infrastructure/terraform/production
project=$(terraform -chdir="$boot" output -raw project_id)
region=$(terraform -chdir="$boot" output -raw region)
bucket=$(terraform -chdir="$boot" output -raw state_bucket)
registry=$(terraform -chdir="$boot" output -raw image_repository)
host=$(terraform -chdir="$boot" output -raw public_host)
image="$registry:manual-$(date -u +%Y%m%d%H%M%S)"
pnpm install --frozen-lockfile
pnpm run check
pnpm --filter web exec playwright install chromium
IMAGE="$image" PUBLIC_HOST="$host" pnpm run test:container --browser
gcloud auth configure-docker "$region-docker.pkg.dev"
push_log=$(docker push "$image")
digest=$(awk '$2 == "digest:" {print $3}' <<< "$push_log")
[[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1
echo "$registry@$digest"
terraform -chdir="$prod" init -lockfile=readonly -backend-config="bucket=$bucket" -backend-config=prefix=production
terraform -chdir="$prod" plan -out=release.tfplan -var="project_id=$project" -var="region=$region" -var="image=$registry@$digest"
```

Verify the project, region, hostname and digest. Stop on unexpected changes or deletions. To publish the reviewed plan, continue in the same shell.

```bash
terraform -chdir="$prod" apply release.tfplan
url=$(terraform -chdir="$prod" output -raw service_url)
pnpm run smoke -- "$url"
echo "$url"
```

## Rollback, monitoring and shutdown

- **Rollback.** A failed public check can mean the new revision is already live. Run Deploy again with the current reviewed `main` SHA and the previous successful `sha256:…` in `rollback_digest`. This restores the image with current infrastructure settings. For a manual rollback, use the same project's retained digest in `digest` and repeat the operator commands from `terraform init` onward. If the image expired, revert the code change and release again. Never replace Terraform state to roll back.
- **Monitoring.** Select your project → Monitoring → Dashboards → **Immune Graph (region)** for requests by response class and p95 latency. In Logs Explorer filter `resource.type="cloud_run_revision" resource.labels.service_name="immune-graph" httpRequest.status>=500`. Remove the status filter to see startup failures. Check **Billing → Reports** for actual charges. Reporting can lag.
- **Retire the demo.** Disable the deployment workflow first. If this dedicated project has nothing else you need, open [IAM & Admin → Settings](https://console.cloud.google.com/iam-admin/settings), verify the project ID and choose [Shut down](https://docs.cloud.google.com/resource-manager/docs/delete-restore-projects). This can permanently delete resources including images and state. Review the final billing report.
