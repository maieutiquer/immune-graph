# Immune Routes

An interactive immunology atlas. Follow one protein from B-cell capture to recognition by a helper T cell, inspect the evidence behind each interaction and try the quiz. The drawings are schematic. Independent [scientific review](./packages/knowledge-base/README.md) is pending.

[Explore the atlas](https://www.immuneroutes.org/) · [Try a shared view](https://www.immuneroutes.org/?step=4&view=anatomy) · [See the release pipeline](https://github.com/maieutiquer/immune-routes/actions/workflows/deploy.yml) · [Review the security controls](./HOSTING.md)

## Engineering highlights

| Design decision | What you can verify |
| --- | --- |
| Share a view without sharing an account | [URL state](./apps/web/app/journey.ts) preserves the scene, selection and return step. [Chrome tests](./apps/web/tests/atlas.spec.ts) exercise deep links, keyboard controls, zoom and recovery after a failed quiz request. |
| Keep private actions bound to the person who opened the dialog | [Session checks](./apps/web/app/auth.server.ts) reject stale saves and passkey changes. [Two-tab tests](./apps/web/tests/account.spec.ts) switch accounts mid-session and check that bookmarks stay separate. |
| Deploy the exact image that passed tests | [CI](./.github/workflows/ci.yml) runs Chrome against the Linux container. [Promotion](./scripts/promote.sh) exercises a tagged Cloud Run revision with zero normal traffic before the service switches. |
| Prove the data can be recovered | [Restore drills](./scripts/recovery/README.md) load encrypted account data into disposable PostgreSQL with the real schema, journal, constraints and restricted grants. Sessions and one-time codes stay out of the backup. |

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

Give each task its own [Git worktree](https://git-scm.com/docs/git-worktree) and branch. From the primary checkout, repeat this with a different task name in each terminal.

```sh
git fetch origin main
git worktree add --no-track -b feat/atlas-search ../ir-search origin/main
cd ../ir-search
fnm use --install-if-missing "$(bash scripts/node-version.sh)"  # if using fnm
pnpm install --frozen-lockfile
pnpm dev
```

Run [pnpm install in each checkout](https://pnpm.io/git-worktrees) even with the global virtual store. Keep `node_modules`, generated files and `.env.postgres` local to that checkout. [Turbo shares its cache](https://turborepo.dev/docs/reference/configuration#cachedir) across worktrees. Only run trusted code on the same machine.

- **Codex** — Choose [Worktree](https://learn.chatgpt.com/docs/environments/git-worktrees) and select the [Immune Routes environment](.codex/environments/environment.toml). Its [setup script](https://learn.chatgpt.com/docs/environments/local-environment) installs locked dependencies. **Run** starts `pnpm dev`. Create a branch before pushing from a detached checkout.
- **Claude Code** — Run [`claude --worktree atlas-search`](https://code.claude.com/docs/en/worktrees) from the primary checkout to create a worktree under `.claude/worktrees/`.
- **Antigravity** — Start [`agy`](https://antigravity.google/docs/rules/) in the new directory. You can also launch `codex` or `claude` there. For [parallel Antigravity workers](https://antigravity.google/docs/dynamic-workflows), request isolated branch workspaces.
- **Docker Sandboxes** — Create [worktrees inside a clone-mode or mountless sandbox](https://docs.docker.com/sandboxes-cli/workflows/git/). Mounting only a host worktree leaves its Git metadata inaccessible to the service scripts. For manual login, set a distinct `IR_DEV_PORT` and [publish the same port](https://docs.docker.com/sandboxes-cli/workflows/development/) on the host so the browser origin matches.

Use the root pnpm commands below. They select the [Compose project](https://docs.docker.com/compose/how-tos/project-name/) for you. Raw Compose commands can target the primary database.

| Resource | Primary checkout | Linked worktree |
| --- | --- | --- |
| `pnpm dev` | `localhost:5173` | Open the printed localhost URL. Set `IR_DEV_PORT` for a stable port. |
| `pnpm db:up` | `immune-routes` on port 5433 | Separate project, credentials and volume with an automatic loopback port. `IR_POSTGRES_PORT` overrides it. |
| `pnpm preview` after a build | `localhost:4173` | Automatic port unless you set `IR_PREVIEW_PORT`. |
| `pnpm run test:container` | `immune-routes:local-amd64` | A tag per worktree. Leave `IMAGE` unset or choose a unique tag. |

Use different values for any port overrides. Keep Google login on the primary origin unless the client allows your exact callback URL. Local cookie names vary by port to avoid overwriting sessions. Browsers still send localhost cookies across ports and share the passkey relying party. Use separate browser profiles for independent manual tests.

Run `pnpm run check` and `pnpm run test:e2e` in each worktree. Run browser suites sequentially **within** a checkout because they write the same reports. Coordinate schema changes and rebase unmerged migrations onto the latest journal before merging. For [lockfile conflicts](https://pnpm.io/git), reconcile the manifests, run `pnpm install`, review the shared `pnpm-lock.yaml` and verify a frozen install.

Stop Vite before `pnpm db:stop`. The data persists and the next `pnpm dev` discovers the current database port. Before discarding a linked worktree, run **`pnpm db:remove` inside it** if you want to delete its development database and volume. This command refuses the primary checkout. Removing or archiving a worktree first can leave its Docker volume behind without the ignored credentials. After saving your changes, remove a manually created worktree from the primary checkout with `git worktree remove ../ir-search`.

## Architecture

React Router loads the catalog and checks quiz submissions on the server. The browser reuses the loaded data and [shared SVG illustrations](./packages/visualisations/src/Artwork.tsx) across views. You can explore anonymously or sign in to save one private bookmark. Better Auth uses [Drizzle](./apps/web/app/schema.server.ts) and PostgreSQL for identities, sessions, verification and rate limits. Quiz answers are never saved.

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
    w1 -.-> w2
    w3 -.-> w2
```

- Routes · [`/api/auth/*`](./apps/web/app/routes/auth.ts), [`/api/account`](./apps/web/app/routes/account.ts), [`/readyz`](./apps/web/app/routes/readyz.ts), [`/`](./apps/web/app/routes/home.tsx), [`/health`](./apps/web/app/routes/health.ts)
- [Journey](./apps/web/app/journey.ts) · 5 steps
- [Catalog](./packages/knowledge-base/src/content.ts) · 13 concepts, 8 claims

<!-- architecture:end -->

Run `pnpm run docs` to refresh this section from the workspace manifests, routes and content.

## Verify and deploy

| Command | What it checks |
| --- | --- |
| `pnpm run check` | Formatting, README architecture, lint, imports, types, unit tests and production build |
| `pnpm run lint` | Type-aware Oxlint rules and Fallow import checks. Use `pnpm run lint:fix` for automatic fixes and Oxfmt formatting. |
| `pnpm run test:e2e` | A preview on a free loopback port with disposable Postgres and the email integration test. Playwright uses installed Google Chrome Stable at 1280 × 720. |
| `pnpm run test:container` | Build the Linux image and check both HTTPS origins. Add `--browser` to run the Chrome suite against the container as in CI. |
| `pnpm run db:check` | Validate [migration history](./apps/web/drizzle) and check for uncommitted schema changes. Generate changes with `pnpm run db:generate --name=<label>` and review the SQL. |
| `pnpm run check:infra` | Terraform formatting, validation and mock plans. Requires Terraform and downloads the pinned provider. |
| `pnpm run check:security` | Read-only [live security review](./HOSTING.md#security-review) for the operator. Use authenticated GitHub CLI access for the full check. Add `--mac` on the backup Mac. The daily workflow runs the `--public` subset. |
| `node scripts/scan-infra.mjs` | Trivy scans tracked Terraform and Dockerfile sources in Docker. CI blocks medium and higher findings. |

[CI](./.github/workflows/ci.yml) tests pull requests without cloud access. Each [push to main](./.github/workflows/main.yml) starts [Deploy](./.github/workflows/deploy.yml). Staging requires successful checks, desktop Chrome tests, a container scan, and verified provenance and software bill of materials (SBOM) signatures. After staging passes its live checks, approve production in GitHub Actions to promote the same image digest. For an existing service, a tagged candidate must pass smoke tests before normal traffic moves. Rollback requires a matching `verified-<digest hex>` tag in the target environment. After public checks, a separate `verified` image package keeps recent good releases independent of failed candidate pushes. Rollback rechecks the digest, vulnerability scan and live candidate without rebuilding main. See [external settings](./HOSTING.md) and [rollback inputs](./.github/workflows/deploy.yml).

After a schema or permissions change, [update the operator’s recovery tools](./scripts/recovery/README.md) and verify both backups against the new schema.

[Dependabot](./.github/dependabot.yml) groups routine updates weekly after a three-day cooldown. Security fixes may arrive sooner. pnpm enforces 72 hours and rejects missing publication dates even on security PRs. Review urgent exceptions separately.

Dependabot updates the exact Node tag and digest in the [Dockerfile](./Dockerfile). CI reads that pin and verifies the distroless image uses the same version. [`.node-version`](./.node-version) selects the local major, and `engines.node` sets the compatibility floor. Change both deliberately for a major upgrade.

After changing a workflow dependency, run [`gh actions-lock`](https://docs.github.com/en/actions/how-tos/secure-your-work/lock-workflow-dependencies) and review the resulting commit pins in [actions.lock](./.github/workflows/actions.lock). CI verifies the lock against upstream. Investigate moved tags before accepting any new commit.
