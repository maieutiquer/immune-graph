# Immune Routes

An interactive immunology atlas. Choose a journey through immune organs, innate defence, adaptive responses or immune disorders. Follow a protein from B-cell capture to recognition by a helper T cell in the illustrated lesson. Every journey has linked evidence and a quiz. The drawings are schematic. Independent [scientific review](./packages/knowledge-base/README.md) is pending.

[Explore the atlas](https://www.immuneroutes.org/) · [Try a shared view](https://www.immuneroutes.org/?step=4&view=anatomy) · [See the release pipeline](https://github.com/maieutiquer/immune-routes/actions/workflows/deploy.yml) · [Review the security controls](./HOSTING.md)

The speech bubble beside a step title toggles [cast commentary](./docs/voice.md) for the current visit. The biological explanation stays visible either way.

## Explore the immune system

Start with [two arms of immunity](https://www.immuneroutes.org/?journey=defences) or compare the [spleen, lymph nodes and gut](https://www.immuneroutes.org/?journey=organs). Try following a connection across journeys. For example, [C3b](https://www.immuneroutes.org/?journey=complement&step=4) links to phagocytosis. Select **Resume journey** to pick up at C3b.

Open the [full network](https://www.immuneroutes.org/?map=all) to search cells, topics or connections. Select a topic in the library or a journey, then switch between **Network**, **Anatomy** and **Mechanism**. The menu beside the view buttons lists the available locations or scenes. A highlighted region shows one example setting. Click a labelled arrow for evidence about that connection or open **Diagram sources** for the whole drawing.

The public [scientific evidence index](https://www.immuneroutes.org/evidence) connects claims to topics, quizzes, labelled connections, anatomical settings and mechanisms. A link such as [C-001](https://www.immuneroutes.org/evidence?claim=C-001) opens the source, locator, limits and uses of that claim. The [reading guide](./packages/knowledge-base/README.md) explains the review process.

**View evidence** gives the claim, source passage and limits for the current topic. Numbers on the overview show reading order. Quiz submissions use the journey ID and choice number, and the server returns feedback without saving answers. Links and private bookmarks keep the journey, step, topic and illustrated view separate.

The [study guide](https://www.immuneroutes.org/guide) and [sitemap](https://www.immuneroutes.org/sitemap.xml) use the same journey catalog. Each journey has one canonical URL. Changing the diagram or resuming a step preserves the shared view without creating another search listing. [Container checks](./scripts/test-response.mjs) compare the sitemap with the links rendered before JavaScript runs.

Try the [engineering case study](https://www.immuneroutes.org/engineering) or browse [selected releases](https://www.immuneroutes.org/releases). The [measurement notes](./docs/search.md) record the first lab traces and how to compare them with field data.

[JSON-LD](./apps/web/app/discovery.ts) describes the website, lessons, study guide and visible evidence sources using the same catalog as the atlas. Journey IDs determine the canonical URL. Search terms, account state and personal profiles stay out of structured data. Project links use [fixed server-side destinations](./apps/web/app/routes/repository.ts) to keep account handles out of page markup. The external repository and its history remain public.

### Following a connection

The original four-link pages could hide the topic a reader just left. On the focused network the previous topic and its connecting phrase now stay visible. The drawing shows up to six neighbours. Open the count for the complete list. **Lesson links** emphasises nearby topics from the active journey. The [selection rule](./apps/web/app/neighbourhood.ts) uses only existing edges, in their published direction. [Graph tests](./apps/web/tests/neighbourhood.test.ts) exercise both directions of every link. A [browser test](./apps/web/tests/learning.spec.ts) retraces two hops and then resumes the original step.

### Returning to a lesson

In **Journeys** or the study guide, guests can opt into device storage. Signed-in learners can opt into account sync. Each store has its own reset and neither imports the other. Opening a shared link can mark a topic visited. Advancing a lesson updates its checkpoint separately from the manual bookmark. A learner can mark a journey finished after a correct response. Completion records no answer or score. The current attempt stays in memory during a topic detour.

**Library** filters unvisited topics and new or updated material. To publish a learning change, increment [catalogVersion](./apps/web/app/progress.ts) once for the release and record the affected topic IDs in [revisions](./apps/web/app/learning.ts). Set `introduced` and `revised` to that version for new topics. For revisions keep the original introduction version (1 for the initial catalog), advance `revised` and add a short note explaining the change. Formatting and software-only releases leave these versions alone. A first visit establishes the baseline without marking the entire catalog new.

## Engineering highlights

| Design decision | What you can verify |
| --- | --- |
| Keep evidence in sync with lessons | The [index](./apps/web/app/evidence.server.ts) reads the same content as the atlas on each release. Searches run locally, keeping typed terms out of request URLs. The index includes public quiz keys behind a disclosure. [Coverage tests](./apps/web/tests/evidence.test.ts) compare the index with the catalog and check diagram destinations. |
| Keep the atlas independent of UI defaults | [Local shadcn controls](./apps/web/app/components/ui) share a [Tailwind theme](./apps/web/app/theme.css). Omitting Preflight protects the custom SVGs. [Browser checks](./apps/web/tests/design-system.spec.ts) cover responsive controls and dialog styles. |
| Keep keyboard navigation usable through a lesson | [Browser tests](./apps/web/tests/navigation.spec.ts) follow a step, a search detour and the return to the lesson. [Accessibility checks](./apps/web/tests/accessibility.spec.ts) pair axe with focus, search feedback and forced-colors tests. See the [screen reader assessment](./docs/accessibility.md) for what readers hear. |
| Share a view without sharing an account | [URL state](./apps/web/app/journey.ts) preserves the scene, selection and return step. [Chrome tests](./apps/web/tests/atlas.spec.ts) exercise deep links, keyboard controls, zoom and recovery after a failed quiz request. |
| Make diagrams usable without dragging | [Gesture tests](./apps/web/tests/gestures.spec.ts) cover anchored zoom, page scrolling and keyboard focus. [Phone tests](./apps/web/tests/mobile.spec.ts) exercise tap controls in Chrome and mobile WebKit. |
| Keep private actions bound to the person who opened the dialog | [Session checks](./apps/web/app/auth.server.ts) reject stale saves and passkey changes. [Two-tab tests](./apps/web/tests/account.spec.ts) switch accounts mid-session and check that bookmarks stay separate. |
| Deploy the exact image that passed tests | [CI](./.github/workflows/ci.yml) runs Chrome against the Linux container. [Promotion](./scripts/promote.sh) exercises a tagged Cloud Run revision with zero normal traffic before the service switches. |
| Diagnose a slow release without recording study sessions | The [dashboard](./infrastructure/terraform/bootstrap/monitoring.tf) compares latency, errors and capacity. [Request tests](./apps/web/tests/report.test.ts) exercise trace isolation and bounded logging. [Follow an incident](./docs/observability.md) from a support report to the serving commit. |
| Prove the data can be recovered | [Restore drills](./scripts/recovery/README.md) load encrypted account data into disposable PostgreSQL with the real schema, journal, constraints and restricted grants. Sessions and one-time codes stay out of the backup. |

[Optional product analytics](./docs/observability.md#voluntary-usage-sharing) measure how often consenting visits reach a quiz. The [browser test](./apps/web/tests/analytics.spec.ts) checks exactly what leaves the browser, exercises withdrawal and completes a quiz while event delivery fails.

### Diagram interaction

Pinch the diagram or use Ctrl+wheel to zoom around a point. Zoom buttons also work with touch, mouse and keyboard. After zooming in, drag, select **Pan controls** for direction buttons, or use arrow keys on the zoom controls. Select **Pan controls** again for zoom and **Fit view**. At normal size a single finger scrolls the page. The full network has a searchable directory so readers can select small or crowded nodes by name.

The mobile layout gives the illustration, captions and controls separate space. Test at [320 CSS pixels](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) and in landscape. The interaction checks follow WCAG 2.2 guidance on [drag alternatives](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html), [target size and spacing](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [visible keyboard focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html).

### Commits and release notes

We ship one application from private workspaces. Rebase merges preserve [Conventional Commits](./docs/release.md#commits-and-production-release-notes). Small, reviewed changelog entries keep parallel PRs independent. [Deploy](./.github/workflows/release.yml) groups the entries since the actual serving commit and saves Markdown after production verification. The image digest identifies the build. Package version bumps can wait until we publish packages independently. [Git history tests](./scripts/release-notes.test.mjs) cover skipped releases and reverts.

## Run locally

Use [Node.js 26](./.node-version) and the [pinned pnpm version](./package.json) from the workspace root. To match CI exactly with fnm, run `fnm use --install-if-missing "$(bash scripts/node-version.sh)"`. Start Docker with Compose v2 or newer. [Install pnpm](https://pnpm.io/installation) if needed. No hosted credentials are required.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` starts PostgreSQL 19 on loopback, waits for it, applies Drizzle migrations and starts Vite. Open **[localhost:5173](http://localhost:5173/)**. Use that exact origin for login. Email signup works immediately with a test address and a unique password. Local development skips email delivery. For optional Google login with a staging client registered for `http://localhost:5173/api/auth/callback/google`, run `GOOGLE_OAUTH_JSON="$(cat ~/Downloads/immune-routes-staging.json)" pnpm dev`.

The database persists after Ctrl+C. Use `pnpm db:stop` to stop it or `pnpm db:up` to start only Postgres and migrate. If port 5433 is occupied, run `IR_POSTGRES_PORT=55433 pnpm dev`. Keep the generated, ignored `.env.postgres` with its named Docker volume `immune-routes_postgres19`. Never use hosted database credentials for development.

Try the [lymph node](http://localhost:5173/?view=anatomy&topic=location) or [molecular contact](http://localhost:5173/?step=4). Search with Cmd/Ctrl+K, select a label and open **View evidence**. **Resume journey** returns from a detour. Shared URLs preserve the step, view and selection against the current catalog. The server checks quiz answers without saving them. Zoom and pan stay local.

Browsing is public. [Staging](https://staging.immuneroutes.org) and [production](https://www.immuneroutes.org) support verified email signup. Google sign-in uses only basic identity scopes, which [Google exempts from the test-user list](https://support.google.com/cloud/answer/15549945) while the apps are in Testing. Within five minutes of signing in, use **Account → Manage passkeys → Add a passkey** to enable device-verified sign-in. Register separately on each host. Your original sign-in method remains available.

### Optional Codex tools

Configure these MCP servers [per user](https://developers.openai.com/codex/config-basic/) so the same setup works across checkouts. Neither server is required for development or CI.

```sh
codex mcp add context7 --url https://mcp.context7.com/mcp
codex mcp add chrome-devtools -- npx -y chrome-devtools-mcp@1.17.0 --headless --isolated --no-usage-statistics --no-performance-crux
codex mcp list
```

- [Context7](https://context7.com/docs/clients/codex) receives documentation queries. Keep them free of secrets and private code. Complete the browser sign-in if prompted.
- [Chrome DevTools](https://github.com/ChromeDevTools/chrome-devtools-mcp) runs headless in a temporary profile with usage statistics and CrUX lookups disabled.

## Parallel worktrees

Agents can run the app and browser tests concurrently in separate Git worktrees. Each gets its own PostgreSQL database, credentials, ports and container image tag. [Regression tests](./scripts/worktree.test.mjs) verify that cleanup stays within the assigned worktree.

## Architecture

React Router loads the catalog and checks quiz submissions on the server. The browser reuses the loaded data and [shared SVG illustrations](./packages/visualisations/src/Artwork.tsx) across views. Better Auth uses [Drizzle](./apps/web/app/schema.server.ts) and PostgreSQL for identities, sessions, verification and rate limits. Quiz answers are never saved.

**Cast commentary** defaults on. Guests keep their choice in this browser (for the visit if storage is blocked). The [account endpoint](./apps/web/app/routes/account.ts) syncs signed-in preferences across devices and updates bookmarks separately. Shared links omit the setting.

Use `COMMENTARY_ENABLED=false pnpm dev` locally. For hosted releases, set the environment’s `commentary_enabled` default to `false` in [Terraform](./infrastructure/terraform/service/service.tf) and deploy. The runtime flag keeps builds portable and needs no database read. It hides commentary and controls on the next page load without erasing preferences. Paid access requires separate server-side checks.

<!-- architecture:start -->

Arrows point to workspace dependencies. Dashed arrows show development dependencies.

```mermaid
flowchart LR
    accTitle: Immune Routes workspace dependencies
    w0["web"]
    w1["@repo/knowledge-base"]
    w2["@repo/typescript-config"]
    w3["@repo/visualisations"]
    w0 --> w1
    w0 --> w3
    w0 -.-> w2
    w1 -.-> w2
    w3 -.-> w2
```

- Routes · [`/api/auth/*`](./apps/web/app/routes/auth.ts), [`/api/account`](./apps/web/app/routes/account.ts), [`/readyz`](./apps/web/app/routes/readyz.ts), [`/.well-known/security.txt`](./apps/web/app/routes/security.ts), [`/privacy`](./apps/web/app/routes/privacy.tsx), [`/terms`](./apps/web/app/routes/terms.tsx), [`/contact`](./apps/web/app/routes/contact.tsx), [`/science`](./apps/web/app/routes/science.tsx), [`/evidence`](./apps/web/app/routes/evidence.tsx), [`/robots.txt`](./apps/web/app/routes/robots.ts), [`/sitemap.xml`](./apps/web/app/routes/sitemap.ts), [`/repository/:resource`](./apps/web/app/routes/repository.ts), [`/engineering`](./apps/web/app/routes/engineering.tsx), [`/releases`](./apps/web/app/routes/releases.tsx), [`/guide`](./apps/web/app/routes/guide.tsx), [`/`](./apps/web/app/routes/home.tsx), [`/health`](./apps/web/app/routes/health.ts), [`/*`](./apps/web/app/routes/missing.tsx)
- [Journeys](./apps/web/app/journey.ts) · 28 journeys, 160 steps including quizzes
- [Catalog](./packages/knowledge-base/src/content.ts) · 141 concepts, 143 topic claims
- [Explore](./apps/web/app/explore.ts) · 33 cells, 280 connections, 17 locations, 59 mechanism scenes, 34 additional claims

<!-- architecture:end -->

Run `pnpm run docs` to refresh this section from the workspace manifests, routes and content.

## Verify and deploy

| Command | What it checks |
| --- | --- |
| `pnpm run check` | Formatting, README architecture, lint, imports, types, unit tests and production build |
| `pnpm run lint` | Type-aware Oxlint rules and Fallow import checks. Use `pnpm run lint:fix` for automatic fixes and Oxfmt formatting. |
| `pnpm run test:e2e` | A preview on a free loopback port with disposable Postgres and the email integration test. Playwright uses installed Google Chrome Stable at 1280 × 720. |
| `pnpm run test:recovery` | Generate an empty recovery template and restore it offline. Verify migration history, application grants and empty account tables using disposable Postgres. |
| `pnpm run test:container` | Build the Linux image and check both HTTPS origins. Add `--browser` to run Chrome and axe against the container. For CI parity, install `pnpm --filter web exec playwright install firefox webkit` and run `CI=true pnpm run test:container --browser`. CI also tests navigation in Firefox and mobile WebKit and fails on retry-only passes. |
| `pnpm run db:check` | Validate [migration history](./apps/web/drizzle) and check for uncommitted schema changes. Generate changes with `pnpm run db:generate --name=<label>` and review the SQL. |
| `pnpm infra:review --drift <target>` | Operator-only comparison on clean main. Exit nonzero on drift or failure. Never applies. Use the same targets as the change review. Keep plans private. |
| `pnpm run check:infra` | Terraform formatting, validation and mock plans. Requires Terraform and downloads the pinned provider. |
| `pnpm run check:security` | Read-only [live security review](./HOSTING.md#security-review) for the operator. Use authenticated GitHub CLI access for the full check. Add `--mac` on the backup Mac. The daily workflow runs the `--public` subset. |
| `pnpm infra:review <base-sha> <target>` | [Review a live Terraform plan](./HOSTING.md#infrastructure-review) on the operator Mac. Keeping state and approval local lets CI check changes without repository admin or cloud administrator credentials. |
| `node scripts/scan-infra.mjs` | Trivy scans tracked Terraform and Dockerfile sources in Docker. CI blocks medium and higher findings. |

[CI](./.github/workflows/ci.yml) tests pull requests without cloud access. Every PR must pass Application, Terraform, Image and desktop Chrome, and CodeQL. Independent PRs can merge without refreshing every branch as main advances. Rebase overlapping work before merging because two passing PRs can still break each other.

Each [push to main](./.github/workflows/main.yml) requests [Deploy](./.github/workflows/deploy.yml). A newer main build cancels superseded CI without interrupting an active deployment or rollback. Staging requires successful checks, desktop Chrome tests, a container scan, and verified provenance and software bill of materials (SBOM) signatures. After staging passes its live checks, approve production in GitHub Actions to promote the same image digest. For an existing service, a tagged candidate must pass smoke tests before normal traffic moves. Rollback requires a matching `verified-<digest hex>` tag in the target environment. After public checks, a separate `verified` image package keeps recent good releases independent of failed candidate pushes. Rollback rechecks the digest, vulnerability scan and live candidate without rebuilding main. See [external settings](./HOSTING.md) and [rollback inputs](./.github/workflows/deploy.yml).

After a schema or permissions change, [update the operator’s recovery tools](./scripts/recovery/README.md) and verify both backups against the new schema.

## Dependency updates

[Dependabot](./.github/dependabot.yml) checks weekly with a three-day cooldown for routine updates. It keeps ecosystems separate and groups coupled packages like Better Auth and Drizzle by family. Review each family’s version compatibility before merging. Check that the Terraform CLI image matches [the local pin](./.terraform-version) and provider roots. Review provider release notes and lockfile diffs directly, especially for the Neon beta.

For a manual pnpm image update, rebase onto main and review the Dockerfile tag and digest. After both cooldowns expire, run `pnpm run sync:pnpm` from the workspace root. It copies the image version to `packageManager`, refreshes the pnpm section of the lockfile and verifies a frozen install. It restores both files on failure or if the application lock changes. Review and commit the two files with the Dockerfile change. A maintainer commit takes the PR out of the signed, single-commit Dependabot watcher. Wait for fresh CI and review before a manual rebase merge.

Security updates can arrive sooner. [pnpm](./pnpm-workspace.yaml) still checks publication dates, a 72-hour minimum age and publishing trust on frozen installs. An urgent fix within that window needs an explicit owner decision. Include the advisory, exposure, release time, provenance checks and expiry in the PR. Add only the [exact patched version](https://pnpm.io/settings/dependency-resolution#minimumreleaseageexclude) under `minimumReleaseAgeExclude` (for example `["example@1.2.3"]`). Keep trust checks and the global delay in place. Review the lockfile diff, run a frozen install and the container suite, then remove the exception and repeat the checks once the release is 72 hours old.

Dependabot updates the exact Node tag and digest in the [Dockerfile](./Dockerfile). CI reads that pin and verifies the distroless image uses the same version. [`.node-version`](./.node-version) selects the local major, and `engines.node` sets the compatibility floor. Change both and `@types/node` together for a major upgrade.

After changing a workflow dependency, run [`gh actions-lock`](https://docs.github.com/en/actions/how-tos/secure-your-work/lock-workflow-dependencies) and review the resulting commit pins in [actions.lock](./.github/workflows/actions.lock). CI verifies the lock against upstream. Investigate moved tags before accepting any new commit.

### Mac dependency reviewer

One incompatible dependency can hold an entire batch. Keep related updates together and independent ecosystems separate so a Docker pin mismatch doesn't block a UI library. The [watcher](./scripts/dependabot.mjs) polls every 30 minutes while the operator is logged in and the Mac is awake. A new eligible PR head gets one [Codex review](./scripts/dependabot-review.mjs) using GPT-6.3 Astra at medium effort and the saved ChatGPT login. Subscription limits apply. The model receives a complete diff, selected main files and usages, check results and upstream research access. It has no shell, apps or GitHub token. The watcher fetches Git objects without checking out or installing PR code.

For GHCR updates, the first authenticated observation of each new image digest starts a local 72-hour cooldown. The watcher records timestamps in `ghcr-*.seen` files and the next eligible time in a per-head `.wait` file. A rebase keeps the same digest’s age. A replacement digest starts its own clock. Unpinned references block automation. On the first poll after all changed images have aged 72 hours, the watcher automatically resumes review and merges if the review and all other gates pass. A sleeping Mac delays that poll. Waiting consumes no model calls.

Run `node scripts/dependabot.mjs --review` to collect decisions without merging in that invocation. Fetch main first. From a clean, trusted checkout at `origin/main` with the pinned Node major, authenticated `gh`, Codex CLI and Python 3, run `bash scripts/setup-dependabot.sh enable` to install or refresh the private copy and **enable automatic rebase merges immediately**, including eligible cached decisions. Repeat after changing the watcher or moving the tools. Stop it with `bash scripts/setup-dependabot.sh disable`. `pnpm run check:security --mac` checks that the plist and loaded job agree on whether the watcher is enabled and compares all six installed scripts with the checkout.

The [policy](./scripts/dependabot-policy.mjs) requires a same-repository Dependabot PR to main with one signed bot commit or a verified exact replay after an owner rebase. Only expected dependency paths qualify. The coordinator checks pnpm alignment, overlaps, main rules, PR and main checks, mergeability and both revisions before merging through the operator's GitHub CLI. A neutral CodeQL result blocks merging. GitHub enforces the expected PR head atomically. Main can still advance in the interval after the last read. A merge starts staging. Production approval stays with the operator.

The only two-commit exception is an automatic pnpm sync. In merge mode, after the GHCR cooldown, the watcher accepts a signed same-major upgrade changing only the first Dockerfile line on the expected Dependabot branch. It checks every pnpm package’s age and integrity metadata against npm, retains the existing platform set and application lock, then asks GitHub to append only `package.json` and `pnpm-lock.yaml` if the original head is unchanged. The Mac never executes the proposed binary. A private `.sync` receipt binds the returned commit to its signed parent. A lost receipt, manual edit or changed platform set requires manual review.

On the new head, Application CI runs `pnpm run sync:pnpm` against the base checkout with the new Dockerfile and requires byte-identical files. The watcher verifies both commits and the registry-derived file contents again, then requires fresh green checks and a review of the combined diff. The usual branch rules and merge gates still apply. Review-only mode never pushes.

Inspect `~/Library/Application Support/Immune Routes/Dependabot/` for private per-head JSON decisions and the scheduled job's `watch.log`. A hold requests a Mac notification. Investigate missing evidence, failures or overlapping changes and rebase or prepare a corrected upgrade as appropriate. A new head gets fresh review. A saved decision cannot authorize a different main revision. An interrupted or invalid review leaves a `.pending` file. Inspect it and the log before explicitly removing it to allow a retry. No review comments or approvals are posted.

### PostgreSQL major upgrades

Keep major upgrades separate from routine [Compose](./compose.yaml) digest updates. Migrations, readiness, the [Neon configuration](./infrastructure/terraform/neon), and [recovery](./scripts/recovery/README.md) all check the server version.

1. Preserve the old image, migration history, backup tools and a verified encrypted snapshot. Give the new major its own local volume. Never mount the old data directory into the new server.
2. Rehearse on disposable databases with synthetic accounts. Update the image pin, version checks, provider configuration, mock tests and recovery scripts together. Run `pnpm run check:infra`, `pnpm run test:email`, `pnpm run test:recovery` and `pnpm run test:container --browser`. Verify both the upgrade and a restore with the matching tools.
3. Rehearse staging before production. Preserve the old database and its deletion protection. Both scheduled backups share installed tooling, so support both majors during the transition or provision separate tools. Before cutover, pause writes, verify the final export and restore to a fresh target. Compare durable data, grants, readiness and sign-in before resuming writes. A rollback after writes resume needs data reconciliation.

## Third-party notices

Production builds publish [browser package and font notices](https://www.immuneroutes.org/third-party-notices.json) from Vite's bundle inventory. The [container test](./scripts/test-response.mjs) checks the served text and flags license identifiers outside the current MIT, ISC and OFL-1.1 set. Review the actual text, attribution and distribution terms before accepting changes to that set or replacing a font. Check separately for copied assets and dependencies embedded inside a package. Dependency review also reports changes outside the browser bundle.

The adapted shadcn components retain their [MIT notice](./apps/web/public/shadcn-license.txt). These notices cover third-party work. This repository does not grant a general reuse license for the project's own code, illustrations or editorial content.
