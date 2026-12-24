# Immune Graph

An interactive immunology atlas. Follow one protein from B-cell capture to recognition by a helper T cell, inspect the evidence behind each interaction and try the quiz. The drawings are schematic. Independent [scientific review](./packages/knowledge-base/README.md) is pending.

## Run locally

Use [Node.js](./.node-version) and the [pinned pnpm version](./package.json) from the workspace root. Start Docker with Compose v2 or newer. [Install pnpm](https://pnpm.io/installation) if needed. No hosted credentials are required.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` starts PostgreSQL 18 on loopback, waits for it, applies Better Auth migrations and starts Vite. Open **[localhost:5173](http://localhost:5173/)**. Use that exact origin for login. Email signup works immediately with a test address and a unique password. Local development skips email delivery. For optional Google login, [register the localhost callback](./HOSTING.md#4-set-up-google-login-and-neon) and run `GOOGLE_OAUTH_JSON="$(cat ~/Downloads/immune-graph-staging.json)" pnpm dev`.

The database persists after Ctrl+C. Use `pnpm db:stop` to stop it or `pnpm db:up` to start only Postgres and migrate. If port 5433 is occupied, run `IG_POSTGRES_PORT=55433 pnpm dev`. Keep the generated, ignored `.env.postgres` with its named Docker volume. Never use hosted database credentials for development.

Try the [lymph node](http://localhost:5173/?view=anatomy&topic=location) or [molecular contact](http://localhost:5173/?step=4). Search with Cmd/Ctrl+K, select a label and open **View evidence**. **Resume journey** returns from a detour. Shared URLs preserve the step, view and selection against the current catalog. Quiz attempts, zoom and pan stay local.

Hosted staging and production use Google sign-in by default. [Enable email and password](./HOSTING.md#optional-email-and-password-setup) by adding Resend credentials and deploying the new secret version. Hosted password signup requires email verification.

## Architecture

React Router loads the catalog and checks quiz submissions on the server. The browser reuses the loaded data and [shared SVG illustrations](./packages/visualisations/src/Artwork.tsx) across views. You can explore anonymously or sign in to save one private bookmark. Better Auth uses PostgreSQL for identities, sessions, verification and rate limits. Quiz answers are never saved.

<!-- architecture:start -->

Arrows point to workspace dependencies. Dashed arrows show development dependencies.

```mermaid
flowchart LR
    accTitle: Immune Graph workspace dependencies
    w0["web"]
    w1["@repo/knowledge-base"]
    w2["@repo/typescript-config"]
    w3["@repo/visualisations"]
    w0 --> w1
    w0 --> w3
    w1 -.-> w2
    w3 -.-> w2
```

- Routes · [`/api/auth/*`](./apps/web/app/routes/auth.ts), [`/api/account`](./apps/web/app/routes/account.ts), [`/readyz`](./apps/web/app/routes/readyz.ts), [`/`](./apps/web/app/routes/home.tsx), [`/healthz`](./apps/web/app/routes/healthz.ts)
- [Journey](./apps/web/app/journey.ts) · 5 steps
- [Catalog](./packages/knowledge-base/src/content.ts) · 13 concepts, 8 claims

<!-- architecture:end -->

Run `pnpm run docs` to refresh this section from the workspace manifests, routes and content.

## Verify and deploy

| Command | What it checks |
| --- | --- |
| `pnpm run check` | Formatting, README architecture, lint, imports, types, unit tests and production build |
| `pnpm run lint` | Type-aware Oxlint rules and Fallow import checks. Use `pnpm run lint:fix` for automatic fixes and Oxfmt formatting. |
| `pnpm run test:e2e` | An isolated Compose database, mocked email verification and desktop/mobile Chromium on port 4173. Run `pnpm --filter web exec playwright install chromium` once first. |
| `pnpm run test:container` | Docker build and HTTPS proxy smoke tests. Add `--browser` for Playwright. |
| `pnpm run check:infra` | Terraform formatting, validation and mock plans. Requires Terraform and downloads the pinned provider. |

[CI](./.github/workflows/ci.yml) checks pull requests and pushes to `main` without cloud credentials. [Deploy](./.github/workflows/deploy.yml) runs manually. Follow the [Cloud Run hosting guide](./HOSTING.md) for setup, cost controls and rollback.
