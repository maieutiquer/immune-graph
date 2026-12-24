# Publish Immune Graph on Cloud Run

**Deploy staging first.** Test the atlas and Google sign-in, then repeat steps 2–6 for production. You can start with Google only, without Resend or a custom sender domain. [Add verified email login later](#optional-email-and-password-setup). Use two Google Cloud projects, two Neon projects and two GitHub environments. Each has its own database, identities, credentials, state and public HTTPS address. Both Cloud Run services are named `immune-graph`. Terraform creates them during release.

The app and deployment checks pin [staging.immuneroutes.org](https://staging.immuneroutes.org) to staging and [immuneroutes.org](https://immuneroutes.org) to production. [Cloud Run domain mapping](https://docs.cloud.google.com/run/docs/mapping-custom-domains) avoids a dedicated load balancer for this showcase. Choose a supported region such as `us-central1`. Google labels direct mapping Preview and recommends a global external Application Load Balancer for production. Revisit this before commercial launch.

## Security review

From a trusted checkout, run `pnpm run check:security` with the repository owner's signed-in GitHub CLI. On the backup Mac use `pnpm run check:security --mac`. The [check](./scripts/check-security.mjs) targets `maieutiquer/immune-graph` and the two public domains. It reads GitHub settings and alerts, HTTPS headers, DNS and registry data. The Mac option checks job status and archive freshness without decrypting anything. No Neon, Google or Resend credentials are needed.

**REVIEW** means a check disagrees with the expected settings. **UNKNOWN** means it could not verify them. Both exit nonzero. **INFO** shows details for human review, including administrator bypass, self-approval, DNSSEC and DMARC policy. A pass covers only the named checks. Review the [latest Deploy run](https://github.com/maieutiquer/immune-graph/actions/workflows/deploy.yml) separately for each environment's deployed revision, signatures and remaining image vulnerabilities.

### Settings outside source control

Use this checklist after provider changes and before a public launch. Repeat project checks for **staging** and **production**. The baseline below records the setup reviewed on 2026-12-24. Recheck live settings before relying on it.

| Where to look | Configuration and manual verification |
| --- | --- |
| GitHub → Settings → [Rulesets](https://github.com/maieutiquer/immune-graph/settings/rules) | **Protect main** is active, with no bypass actors. Block deletion and force pushes. Require a PR, resolved conversations, an up-to-date branch, the three [CI jobs](./.github/workflows/ci.yml) and CodeQL at medium or higher. The solo-owner setup requires zero approving PR reviews. |
| GitHub → Settings → [Actions → General](https://github.com/maieutiquer/immune-graph/settings/actions) | Allow GitHub-owned actions plus `pnpm/setup@*` and `google-github-actions/auth@*`. Require SHA pinning, read-only token defaults and first-time contributor approval. Workflow PR approval is disabled. See [the workflow lock](./.github/workflows/actions.lock). |
| GitHub → Settings → [Environments](https://github.com/maieutiquer/immune-graph/settings/environments) | Both accept only the `main` branch. Staging is automatic. Production requires the owner and allows self-review and administrator bypass. Compare [the nine variables](#5-release-through-github) with bootstrap outputs and enabled secret versions. No repository or environment Actions secrets. |
| GitHub → [Security](https://github.com/maieutiquer/immune-graph/security) | Inspect access and alerts. Enable Dependabot alerts and security updates, secret scanning with push protection and CodeQL default setup for Actions and JavaScript/TypeScript. Recheck collaborators, installed apps and deploy keys separately. |
| Google Cloud → Billing, IAM, Secret Manager | Separate projects linked to billing, both in `us-central1`. Private bootstrap settings enable the budget and email channel. Check budget notifications at $1 and $5 per project, with no guaranteed spending cap. Review IAM for unexpected members, user-managed service account keys and leftover first-deploy grants. Match the three pinned secret versions to [the containers](./infrastructure/terraform/bootstrap/secrets.tf) without viewing values. |
| Google Auth Platform → [Audience](https://console.cloud.google.com/auth/audience), Clients, Data Access | Both apps are **External → Testing**, including the production host. Check the support contact, test users, basic identity scopes and each web client's exact HTTPS callback from [step 4](#4-set-up-google-login-and-neon). Review publishing separately before commercial launch. |
| Google Cloud → [Error Reporting](https://console.cloud.google.com/errors) → Configure Notifications | Each project's matching email channel was selected manually after Terraform created it. Confirm the recipient and [notification settings](#monitoring-and-recovery). Check GitHub Actions failure notifications separately. |
| [Neon](https://console.neon.tech) → Projects → Roles & Databases | `immune-graph-staging` and `immune-graph-production` use Ohio, PostgreSQL 18 and `neondb`. Review organization members, keys and authorized apps. Confirm owner access stays with operators. Compare runtime and recovery grants against [migration](./apps/web/scripts/migrate.ts) and [backup role](./apps/web/scripts/backup-role.ts) SQL. Temporary Neon and Google CLI sessions for the backup setup were revoked. |
| Resend → [Domains](https://resend.com/domains) and [API keys](https://resend.com/api-keys) | Both [sender domains](#optional-email-and-password-setup) verified, TLS enforced, tracking unconfigured. Each `immune-graph-<environment>-mail` key has sending access only to its matching domain. Recheck scope and remove obsolete keys after rotation. Public DNS alone cannot establish key permissions or mail delivery. |
| Porkbun → Domain Management → `immuneroutes.org` | Check transfer lock, renewal date, auto-renewal, payment method, contact verification and WHOIS privacy. Compare DNS with [step 6](#6-revoke-temporary-access-and-verify) and Resend's records. Preserve Search Console ownership TXT. The public registry showed a registrar transfer lock and no DNSSEC delegation. Root [DMARC](https://resend.com/docs/dashboard/domains/dmarc) was monitoring only (`p=none`). Verify renewal and privacy in a signed-in session. |
| Operator Mac | Review [daily recovery](#daily-account-backups-on-macos), run a restore drill and confirm separate offline key and archive copies. Check MFA and recovery access directly in every provider account. |

### Checking infrastructure drift

The [Neon](./infrastructure/terraform/neon), [bootstrap](./infrastructure/terraform/bootstrap) and [Cloud Run service](./infrastructure/terraform/service) configurations cover resources they manage. The local mock tests do not query live resources. With authorized temporary access and the existing state, select the matching workspace from [step 3](#3-bootstrap-the-project). Use `bootstrap plan -var-file="$vars" -detailed-exitcode` or `TF_WORKSPACE="$target" terraform -chdir=infrastructure/terraform/neon plan -var="org_id=$neon_org_id" -detailed-exitcode`. [Exit codes](https://developer.hashicorp.com/terraform/cli/commands/plan#detailed-exitcode) are 0 for no changes, 2 for a proposed change and 1 for an error. Review privately. Never apply during an audit or initialize replacement state. For Cloud Run compare the serving revision and digest with the last successful release for that environment. Keep all state, local variables, logs containing account details and recovery material outside Git.

For changes made through a provider console or CLI, record the date, environment, new setting and verification method here. Keep credentials, account identifiers and personal addresses private. Git history records documented changes. Provider activity logs, when available, are the evidence for who changed a live setting.

## 1. Prepare once

In [Google Search Console](https://search.google.com/search-console), sign in as the Google account that runs Terraform locally. Add a **Domain** property for `immuneroutes.org`, publish its TXT record in the registrar's DNS settings, click **Verify** and keep the TXT record. The same owner can map both hosts.

- Use a trusted, reviewed checkout of [maieutiquer/immune-graph](https://github.com/maieutiquer/immune-graph) on `main`. Run commands from the repository root in **Bash** on your Mac. Install the versions in [`.node-version`](./.node-version) and [`packageManager`](./package.json) using [pnpm's installation guide](https://pnpm.io/installation).
- With [Homebrew](https://brew.sh), install any missing tools. Match [Terraform 1.17.3](https://releases.hashicorp.com/terraform/1.17.3/) if Homebrew installs a newer minor version. [Google login](https://docs.cloud.google.com/sdk/gcloud/reference/auth/login) opens a browser and replaces the local Application Default Credentials Terraform uses.
- New to Google Cloud? Start at [Google Cloud Free](https://cloud.google.com/free). Billing and a payment method are required. Eligible new customers get $300 in credit for up to 90 days. The trial stops when credit or time runs out unless you upgrade. The [monthly Free Tier](https://docs.cloud.google.com/free/docs/free-cloud-features) continues on a paid account, **which charges for overages**.

```bash
brew install --cask gcloud-cli
brew install gh
brew tap hashicorp/tap
brew install hashicorp/tap/terraform
terraform version
gcloud auth login --update-adc
gh auth status --hostname github.com || gh auth login --hostname github.com --web
pnpm install --frozen-lockfile
```

### Can this stay free?

Yes, within limits. The optional email service needs a domain you control. Public traffic, extra images, secret rotations, logs and network transfer affect costs. Google aggregates allowances across a billing account.

| Product | Cost controls |
| --- | --- |
| [Cloud Run](https://cloud.google.com/run/pricing) | Request billing, zero to two instances per service. Monthly Tier 1 allowance includes 2 million requests, 180,000 vCPU-seconds and 360,000 GiB-seconds. Choose `us-central1` (Iowa) for eligible state storage and 1 GiB of transfer **within North America**. Budget separately for European traffic. |
| [Neon Free](https://neon.com/docs/introduction/plans) | Each project gets 1 GB of storage, 100 compute-unit hours and 5 GB of egress monthly. Compute sleeps after five idle minutes. Avoid continuous database probes. |
| [Secret Manager](https://cloud.google.com/secret-manager/pricing) | Three versions per project use all six free active versions. Disabled versions still count. The first 10,000 accesses per month are free. |
| Optional [Resend Free](https://resend.com/docs/knowledge-base/account-quotas-and-limits) | Three verified domains, 100 emails per UTC day and 3,000 per month, shared by both environments. Each recipient counts. The [default API limit](https://resend.com/docs/api-reference/rate-limit) is 10 requests/second per team. |
| [Artifact Registry](https://cloud.google.com/artifact-registry/pricing) | 0.5 GiB-month free across both projects. Cleanup expires images older than seven days except the newest three per repository. This can still exceed the allowance. |

## 2. Create one environment

1. Open [New project](https://console.cloud.google.com/projectcreate). Name it **Immune Graph Staging** or **Immune Graph Production**, select billing and **No organization** for a personal project if offered, then **Create**. Copy the generated **Project ID**. In [Billing → My projects](https://console.cloud.google.com/billing/projects), confirm the account. To attach it, click **⋮ → Change billing → select account → Set account**. Use an account with permission to enable APIs, manage IAM and allow [public access](https://docs.cloud.google.com/run/docs/authenticating/public).
2. Optional [spend cap](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps) where available. Select this project → **Billing → Budgets & alerts → Create new budget → Spend cap enforcement**. Choose this project and **Cloud Run**, enter an affordable monthly target and click **Next → Finish**. Enforcement can lag and can pause Cloud Run based on gross costs before credits. Other products remain billable.
3. Sign up for [Neon Free](https://console.neon.tech). Select the intended Free organization. Copy its ID (`org-…`) from **Settings**. Under **Settings → API keys** create a temporary [organization API key](https://neon.com/docs/manage/api-keys). Keep it in a password manager. Terraform will create the database project in step 3. If onboarding already created your intended project, use the console alternative below and skip the API key.
4. In [GitHub → Settings → Environments](https://github.com/maieutiquer/immune-graph/settings/environments), click **New environment**. Enter exactly `staging` or `production` → **Configure environment**. Under **Deployment branches and tags**, select **Selected branches and tags → Add deployment branch or tag rule → Branch**, enter `main` and save. Protect `main`. For production, require a reviewer. A sole owner can select their own account and allow self-review. Leave staging without required reviewers.

For a [private repository on GitHub Free](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), skip GitHub setup, set `use_github=false` below and use [operator deployment](#operator-deployment) after step 4.

## 3. Bootstrap the project

Start a fresh Bash shell with `bash` for each environment. Set the target and matching project ID. Change `repo` for a fork you control. Keep the same shell through step 6. Stop on errors.

```bash
set +x
set -euo pipefail
umask 077
target=staging                 # then production in a fresh shell
project=REPLACE_WITH_PROJECT_ID
repo=maieutiquer/immune-graph
use_github=true
boot=infrastructure/terraform/bootstrap
vars="$target.tfvars"
workspace="$target"
[[ "$target" == staging || "$target" == production ]] || exit 1
gcloud services enable serviceusage.googleapis.com cloudresourcemanager.googleapis.com --project="$project"
```

### Neon database

The [Neon Terraform root](./infrastructure/terraform/neon) pins the [official beta provider](https://neon.com/docs/reference/terraform). It creates a separate project for each environment and exports only the project ID. The API key grants administrative access. Use it only for these commands on your Mac. Never pass it to the app, the other Terraform roots or GitHub.

```bash
(
  unset TF_WORKSPACE TF_LOG TF_LOG_PATH
  neon=infrastructure/terraform/neon
  terraform -chdir="$neon" init -lockfile=readonly
  terraform -chdir="$neon" workspace select -or-create "$target"
  read -r -p "Neon Free organization ID: " neon_org_id
  read -rs -p "Neon organization API key: " NEON_API_KEY
  printf '\n'
  export NEON_API_KEY
  terraform -chdir="$neon" apply -var="org_id=$neon_org_id"
  terraform -chdir="$neon" output -raw project_id
)
```

Check the proposed project name (`immune-graph-staging` or `immune-graph-production`) and region before approving. The key leaves scope when the subshell exits. Revoke the temporary key in Neon after provisioning. Back up `infrastructure/terraform/neon/terraform.tfstate.d/<target>/terraform.tfstate` encrypted outside the checkout.

**Console alternative.** To skip the beta provider, choose **New Project → AWS US East (Ohio) → Services → Postgres database → PostgreSQL 18 → Create project**. Keep the default `neondb` and leave Neon Auth off. Use one creation method per project.

### Google Cloud resources

Use a separate [local Terraform workspace](https://developer.hashicorp.com/terraform/cli/workspaces) and settings file per project. **Existing production deployments** must keep the original `default` workspace and state. If you have an existing `terraform.tfvars`, rename it to `production.tfvars` without replacing any existing file. Preserve its project and region. Set `environment = "production"`. On an existing service skip the temporary first-deployment grant.

```bash
if [[ "$target" == production && -s "$boot/terraform.tfstate" ]]; then workspace=default; fi
if [[ ! -e "$boot/$vars" ]]; then
  cp -n "$boot/terraform.tfvars.example" "$boot/$vars"
fi
if [[ "$use_github" == true ]]; then
  gh api "repos/$repo" --jq '{github_repository:.full_name,github_repository_id:.id,github_owner_id:.owner.id}'
fi
open -e "$boot/$vars"
```

In TextEdit set `environment`, `project_id` and `github_enabled` to match the shell values. For GitHub paste the repository name and numeric IDs above, keeping all three quoted. For manual deployment omit those three lines. Keep `first_deploy = false`. Optionally uncomment `billing_account` and enter the billing ID to receive alerts at 1 and 5 billing-currency units. Alerts cannot stop spending. **Save and close**.

```bash
unset TF_WORKSPACE TF_LOG TF_LOG_PATH
terraform -chdir="$boot" init -lockfile=readonly
terraform -chdir="$boot" workspace select -or-create "$workspace"
export TF_WORKSPACE="$workspace"
bootstrap() { terraform -chdir="$boot" "$@"; }
bootstrap workspace show
grep -E '^(environment|region|github_enabled|first_deploy|enable_domain_mapping) ' "$boot/$vars"
```

Check the workspace, target, region and project. For a **new service** use the first command below. For an existing service use `bootstrap apply -var-file="$vars"` instead. Review the plan before typing `yes`. Stop on unexpected deletions or replacements.

```bash
bootstrap apply -var-file="$vars" -var="first_deploy=$use_github"
[[ "$(bootstrap output -raw project_id)" == "$project" && "$(bootstrap output -raw environment)" == "$target" ]] || exit 1
url=$(bootstrap output -raw service_url)
echo "$url/api/auth/callback/google"
```

[Bootstrap](./infrastructure/terraform/bootstrap) creates the registry, state bucket, runtime account, secret containers and dashboard. GitHub mode also creates a short-lived identity path restricted to this repository, environment and the dispatched `deploy.yml` workflow on `main`. Back up `bootstrap/terraform.tfstate.d/<workspace>/terraform.tfstate` securely outside the checkout, or `bootstrap/terraform.tfstate` for default. Never commit state, plans, credentials or local variables.

## 4. Set up Google login and Neon

1. In the **matching Google project**, open [Google Auth Platform → Branding](https://console.cloud.google.com/auth/branding) → **Get started**. Enter app name and support email → **Next → External → Next**, supply a contact email, review the policy and finish with **Create**. Under [Audience](https://console.cloud.google.com/auth/audience) keep staging in **Testing** and add your account under **Test users**. Basic Google sign-in can be [exempt from tester restrictions](https://support.google.com/cloud/answer/15549945). Staging is public.
2. In [Data Access](https://console.cloud.google.com/auth/scopes) select only the basic identity scopes `openid`, `userinfo.email` and `userinfo.profile`. In [Clients](https://console.cloud.google.com/auth/clients) click **Create client → Web application**. Under **Authorized redirect URIs → Add URI**, paste the exact URL printed above, ending in `/api/auth/callback/google`. For local testing, add `http://localhost:5173/api/auth/callback/google` to the staging client only. Click **Create → Download JSON**. Rename the [web client file](https://developers.google.com/identity/protocols/oauth2/web-server) to `immune-graph-staging.json` or `immune-graph-production.json` in your Downloads folder, outside the repository. Keep the full, unedited JSON with `web.client_id` and `web.client_secret` private.
3. In the matching Neon project click [Connect](https://neon.com/docs/connect/connect-from-any-app). Select the default branch, `neondb` and `neondb_owner`. Turn **Connection pooling off**. Copy only the direct PostgreSQL URL, without a `psql` command or quotes. Keep this owner credential in your password manager.

The [provisioning script](./apps/web/scripts/migrate.ts) applies the schema and creates `immune_graph_staging` or `immune_graph_production` as a non-superuser with a random password and limited table permissions. No manual role setup is needed. It generates the application's pooled `-pooler` URL with `sslmode=verify-full`. **Run it once per new Neon project.** The owner URL goes only to the local script. Secret values go directly to [Secret Manager](https://docs.cloud.google.com/sdk/gcloud/reference/secrets/versions/add), never to GitHub or Terraform.

```bash
oauth="$HOME/Downloads/immune-graph-$target.json"
[[ -s "$oauth" ]] || exit 1
add_version() {
  local name number
  name=$(gcloud secrets versions add "$1" --project="$project" --data-file="$2" --format='value(name)') || return 1
  number=${name##*/}
  [[ "$number" =~ ^[1-9][0-9]*$ ]] || return 1
  printf '%s\n' "$number"
}
with_owner() {
  local owner
  IFS= read -rs -p "Paste the direct Neon owner URL and press Enter: " owner </dev/tty
  printf '\n' >&2
  printf '%s' "$owner" | node apps/web/scripts/migrate.ts "$@"
}
pooled=$(with_owner provision "$target")
```

```bash
[[ "$pooled" == postgres*://immune_graph_"$target":*@*-pooler.* && "$pooled" != *$'\n'* ]] || exit 1
if dbver=$(printf '%s' "$pooled" | add_version immune-graph-database-url -); then
  unset pooled
else
  echo 'Database secret upload failed. Retry this block in the same shell.'
fi
```

### Start with Google only

After the database upload succeeds, generate the session signing secret **once per environment**. The app enables Google login and blocks all password and email-code endpoints when this JSON contains only the signing secret. Keep this secret when adding email later.

```bash
authver=$(node -e '
  const secret = require("node:crypto").randomBytes(32).toString("hex");
  process.stdout.write(JSON.stringify({secret}));
' | add_version immune-graph-auth-secret -)
```

Upload the Google client once. Move the downloaded OAuth credentials to encrypted storage and clear the clipboard. Save only **version numbers** for GitHub. If needed, look them up under **Security → Secret Manager → secret name → Versions**.

```bash
googlever=$(add_version immune-graph-google-oauth "$oauth")
printf 'Database %s, auth %s, Google %s\n' "$dbver" "$authver" "$googlever"
```

## 5. Release through GitHub

Set the nine [environment variables](https://cli.github.com/manual/gh_variable_set) for this target. The last command prints the full SHA of `main`.

```bash
set_var() { gh variable set "$1" --repo "$repo" --env "$target" --body "$2"; }
while read -r variable output; do
  value=$(bootstrap output -raw "$output")
  set_var "$variable" "$value"
done <<'VARS'
GCP_PROJECT_ID project_id
GCP_REGION region
GCP_PUBLIC_HOST public_host
GCP_STATE_BUCKET state_bucket
GCP_WORKLOAD_IDENTITY_PROVIDER workload_identity_provider
GCP_DEPLOY_SERVICE_ACCOUNT deploy_service_account
VARS
set_var GCP_DATABASE_SECRET_VERSION "$dbver"
set_var GCP_AUTH_SECRET_VERSION "$authver"
set_var GCP_GOOGLE_OAUTH_SECRET_VERSION "$googlever"
gh api "repos/$repo/commits/main" --jq .sha
```

Alternatively use **Settings → Environments → target → Environment variables → Add environment variable**. Match the first six names to `bootstrap output` without display quotes, then enter the three numeric versions.

### Release and approve

1. A merge or direct push to `main` starts [Deploy](https://github.com/maieutiquer/immune-graph/actions/workflows/deploy.yml) through [Start release](./.github/workflows/main.yml). The small launcher dispatches the pushed SHA to match the existing Google identity policy. Open the **Deploy** run for the actual test and release results. Pull requests run only [CI](./.github/workflows/ci.yml).
2. CI checks the app, database integration and Terraform. It builds one Linux AMD64 OCI image, loads it into Docker, checks its image ID and tests it with disposable Compose Postgres and the Ubuntu runner’s Chrome Stable at 1280 × 720. Login tests disable tracing. Trivy scans the runtime image. Any critical finding or high finding with a fix blocks deployment. Review other findings in the image job. The archive and SPDX SBOM stay in this run for seven days. A separate job signs the image digest and its SBOM, then verifies both against the repository, workflow and commit before staging. The image contains no environment credentials.
3. [Release image](./.github/workflows/release.yml) validates the manifest digest, publishes it unchanged into the staging registry and applies Terraform. It checks the Cloud Run revision and the public URL. For a brand new service, complete step 6 before relying on its custom domain.
4. Try [staging](https://staging.immuneroutes.org). In that same **Deploy** run choose **Review deployments → production → Approve and deploy**. The protected job publishes the same digest to the production project and runs the same checks. Production stays unchanged until approval. A newer `main` invalidates old approvals.
5. For initial setup, an expired artifact or a configuration-only release, choose **Deploy → Run workflow**, select `main`, paste the current full commit ID into `approved_sha` and leave both rollback fields at their defaults. This runs the whole pipeline. If only staging is configured, wait to approve until production is prepared.

## 6. Revoke temporary access and verify

As soon as `immune-graph` exists under [Cloud Run → Services](https://console.cloud.google.com/run), even if the public check failed, run the following for GitHub deployments. Confirm the plan removes the project-wide creation and service policy grant and limits updates to this service. Type `yes` and back up the updated local state.

```bash
bootstrap apply -var-file="$vars"
echo "$url"
```

**First domain setup for this environment.** In `$boot/$vars` set `enable_domain_mapping = true` and keep `first_deploy = false`. Review the plan for the matching hostname. Keep this setting enabled in future applies.

```bash
bootstrap apply -var-file="$vars"
bootstrap output domain_records
```

In Porkbun **Domain Management → immuneroutes.org → DNS**, publish every returned record for this environment. Use the root (blank host) for production and `staging` for staging. Replace only conflicting parking records. Preserve ownership TXT records and mail settings. Wait for Cloud Run to issue its managed TLS certificate, then run `pnpm run smoke "$url"` and open that HTTPS address. Back up the updated bootstrap state.

Check `/health` for process health and `/readyz` once for database connectivity. Continuous readiness polling can keep Neon awake.

Sign in with Google, save a bookmark, sign out, then sign back in to resume. No email code is needed. Leave Google OAuth in **Testing** during your own tests. The GitHub environment name and Google's publishing status are separate. Before opening Google login to the public, review [Google's production requirements](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance) and [brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification). Google can require proof of domain ownership for public branding independently of email delivery.

**After staging succeeds**, repeat steps 2–6 with `target=production`, a different Google project ID, a fresh Neon project and the production OAuth client.

## Optional email and password setup

Use separate sending subdomains of `immuneroutes.org` to isolate mail settings from the website.

1. In [Resend → Domains](https://resend.com/domains) click **Add Domain**. Verify `staging-auth.immuneroutes.org` and `auth.immuneroutes.org` separately. Use enforced TLS for both senders.
2. Open **Records**. In your DNS provider, add the [sending records](https://resend.com/docs/add-a-domain) exactly as shown for DKIM and SPF (TXT and MX or CNAME, including priority where shown). Keep CNAME records DNS-only and leave existing root mail records alone. Wait for **Verified**. DNS changes can take up to 72 hours. Leave click and open tracking off.
3. In [Resend → API Keys](https://resend.com/api-keys) choose **Create API Key**, name it for the environment, select [Sending access](https://resend.com/docs/create-an-api-key) and restrict it to that environment's verified subdomain. Create a separate key per environment.

Start with staging. In the step 3 Bash shell, reuse the `add_version` function from step 4 and the current `authver` for this environment (the value of `GCP_AUTH_SECRET_VERSION`). Confirm `project` and `target`. This requires an authorized operator who can read the pinned version. The command keeps the signing secret and adds the sender and key in a new Secret Manager version. Never print the secret bundle.

```bash
set +x
domain=immuneroutes.org
[[ "$authver" =~ ^[1-9][0-9]*$ ]] || exit 1
enable_email() {
  local sender key existing bundle
  sender="no-reply@auth.$domain"
  if [[ "$target" == staging ]]; then sender="no-reply@staging-auth.$domain"; fi
  IFS= read -rs -p "Paste the Resend key for $sender and press Enter: " key </dev/tty || return 1
  printf '\n' >&2
  existing=$(gcloud secrets versions access "$authver" --secret=immune-graph-auth-secret --project="$project") || return 1
  bundle=$(printf '%s\n%s\n%s' "$sender" "$key" "$existing" | node -e '
    const [from, resendKey, ...json] = require("node:fs").readFileSync(0, "utf8").split("\n");
    if (!/^re_\S+$/.test(resendKey)) process.exit(1);
    let secret;
    try { secret = JSON.parse(json.join("\n")).secret; } catch { process.exit(1); }
    if (typeof secret !== "string" || secret.length < 32) process.exit(1);
    process.stdout.write(JSON.stringify({secret, resendKey, from}));
  ') || return 1
  printf '%s' "$bundle" | add_version immune-graph-auth-secret -
}
authver=$(enable_email)
if [[ "$use_github" == true ]]; then
  gh variable set GCP_AUTH_SECRET_VERSION --repo "$repo" --env "$target" --body "$authver"
fi
```

Redeploy the reviewed commit to that environment (step 5 or operator deployment). The new revision automatically displays both options. Creating a Resend account alone does not update Cloud Run. Existing Google users should continue using Google. Automatic account linking is off, so test password signup with a different address.

1. Register with an email and password. Check the sender matches this environment, enter the **six-digit verification code**, try the quiz and sign out.
2. Choose **Forgot password**, request a fresh **six-digit reset code**, set a new password and confirm you can sign in. If delivery fails, check [Resend Emails](https://resend.com/emails), spam, domain verification, key restrictions and remaining quota.

Repeat for production after verifying staging. To go back to Google only, pin the previous Google-only version and deploy again. This blocks password login for existing password users as well.

## Operator deployment

Use this alternative after step 4 with GitHub disabled and Docker running. These commands upload the image. Keep the hosted service on its default [GCS workspace](https://developer.hashicorp.com/terraform/language/backend/gcs) with a separate bucket and prefix per environment, independent of the local bootstrap workspace.

```bash
region=$(bootstrap output -raw region)
bucket=$(bootstrap output -raw state_bucket)
registry=$(bootstrap output -raw image_repository)
host=$(bootstrap output -raw public_host)
image="$registry:manual-$(date -u +%Y%m%d%H%M%S)"
pnpm run check
# Install Google Chrome Stable before running the browser checks.
IMAGE="$image" pnpm run test:container --browser
node scripts/scan-image.mjs --docker "$image" "$(mktemp -d)/sbom.spdx.json"
gcloud auth configure-docker "$region-docker.pkg.dev"
push_log=$(docker push "$image")
digest=$(awk '$2 == "digest:" {print $3}' <<< "$push_log")
[[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1
echo "$registry@$digest"
```

```bash
service_tf() {
  TF_WORKSPACE=default TF_DATA_DIR="$PWD/infrastructure/terraform/service/.terraform/$target" \
    terraform -chdir=infrastructure/terraform/service "$@"
}
service_tf init -lockfile=readonly -backend-config="bucket=$bucket" -backend-config="prefix=$target"
service_tf plan -out="$target.tfplan" -var="project_id=$project" -var="region=$region" \
  -var="environment=$target" -var="image=$registry@$digest" \
  -var="database_secret_version=$dbver" -var="auth_secret_version=$authver" \
  -var="google_oauth_secret_version=$googlever"
```

Inspect the target, hostname, versions and digest. Stop on unexpected changes. To publish, run `service_tf apply "$target.tfplan"`. On creation, run `pnpm run smoke "$(bootstrap output -raw cloud_run_url)" "$host"`, then complete domain setup and verification in step 6. For later releases run `pnpm run smoke "$url"`. Manual deployments have no temporary GitHub access to revoke.

## Credential handling

- Keep staging and production users, API keys, OAuth clients, signing secrets and backups separate. Use MFA on administrator accounts. A deployer can run code with access to runtime secrets, so restrict changes to `main` and production approvals.
- To rotate a key, add a new version of its existing secret, update the matching GitHub version variable and redeploy. Preserve the existing signing secret when changing only Resend settings. Test sign-in before revoking old credentials and retiring obsolete versions. For a suspected leak, revoke affected access immediately and invalidate affected sessions. Keep recovery copies of the database and signing secret encrypted.
- Keep secrets out of commands, shell tracing, chat and CI logs. Don't share Terraform plans, state or database backups. The deployment job uses GitHub OIDC and only passes secret references. Google delivers pinned values to the runtime.

## Monitoring and recovery

- In each project, set `error_email` in the private bootstrap variables and apply. In **Error Reporting → Configure Notifications**, select the matching email channel and save. [Google sends notifications](https://docs.cloud.google.com/error-reporting/docs/notifications) for new and recurring resolved error groups. In **Monitoring → Dashboards**, check HTTP errors, latency and authentication events. Individual limits log warnings. Shared budget exhaustion and service errors also create error events. Revisit client IP handling before adding a proxy in front of Cloud Run.
- [Availability](./.github/workflows/availability.yml) checks both public hosts hourly and includes database readiness daily and on manual runs. Enable GitHub Actions failure notifications. Scheduled runs can be delayed or disabled after repository inactivity. Check Resend separately if delivery fails. The application allows up to 20 staging and 75 production email attempts per UTC day.

### Daily account backups on macOS

Use a FileVault-protected Mac with Docker, Python 3 and [age](https://github.com/FiloSottile/age). In Bash at the repository root, run once per environment after provisioning. Confirm the direct Neon owner URL belongs to the selected environment. Repeat after reviewing changes to the backup script or Compose PostgreSQL image to update the installed copy.

```bash
set +x
set -eo pipefail
target=staging # repeat for production
(
  IFS= read -rs -p "Direct Neon owner URL for $target: " owner </dev/tty
  printf '\n' >&2
  printf '%s' "$owner" | bash scripts/recovery/setup.sh "$target" prepare
)
bash scripts/recovery/setup.sh "$target" enable
root="$HOME/Library/Application Support/Immune Graph/Recovery"
bash "$root/backup.sh" "$target" verify "$root/$target/$(date -u +%F).dump.age"
```

The user LaunchAgent checks hourly while logged in. Keep Docker running. Check the latest archive date and `schedule.log` under `$root/$target`. It retries missed runs and pauses exports above 64 MiB pending a transfer budget review. A restricted reader exports users, saved places, linked accounts and passkeys. Each encrypted export must restore into isolated disposable PostgreSQL before it counts toward the seven daily copies. Sessions and transient codes expire outside the backup.

Store a separate encrypted offline copy of the archives and protect each `identity.txt` separately from the Mac. Losing the key makes backups unusable. To recover, verify the chosen archive, provision an empty database with the matching schema and import only the archived table data with `age -d` piped to `pg_restore --data-only` in a trusted environment. Preserve the signing secret for encrypted OAuth data. Review deleted accounts and revoked credentials since the backup, check permissions and test sign-in before switching traffic. Keep the old database available for rollback.

## Updates, rollback and costs

- **Updates.** For schema changes, back up Neon, inspect the migration and run `with_owner migrate "$target"` with the target's direct owner URL before deploying. Reuse the step 4 helper definition in a new Bash session with shell tracing off. Keep schema changes compatible with the live app. For ordinary releases merge to `main`, verify staging, then approve production in the resulting Deploy run.
- **Rollback.** A failed public check can mean the new revision is already live. In **Deploy → Run workflow**, supply the current main SHA, select `rollback_environment` and enter a retained, previously successful project-local `sha256:…` in `rollback_digest`. This retests the retained image and targets only that environment. Production still requires approval. Older images built for a single hostname may fail the new two-origin checks. Revert the affected code on main if needed. Operators can set `digest` to that retained value and repeat from `service_tf init`. An image rollback preserves the current database, secrets and infrastructure. If the image expired, revert the code and release again. Never replace Terraform state to roll back.
- **Monitoring.** In **Monitoring → Dashboards → Immune Graph (region)** inspect status classes and p95 latency. In Logs Explorer filter `resource.type="cloud_run_revision" resource.labels.service_name="immune-graph" httpRequest.status>=500`. Remove the status filter for startup failures. Check **Billing → Reports** for actual charges.
- **Retirement.** Disable releases first. Only after backing up and confirming the dedicated project can be deleted, use [IAM & Admin → Settings → Shut down](https://docs.cloud.google.com/resource-manager/docs/delete-restore-projects). This can permanently remove images and state. Retire the separate Neon project independently.
