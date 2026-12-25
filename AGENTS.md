# Immune Routes

- Use [one worktree per parallel task](README.md#parallel-worktrees). Select the pinned Node version and run `pnpm install --frozen-lockfile` in each new checkout. Never copy `node_modules` or `.env.postgres` between worktrees.
- Use root pnpm commands for local services. Open the printed localhost URL. Stop only your own server and database with Ctrl+C and `pnpm db:stop`. Use `pnpm db:remove` only when discarding a linked worktree's database. Coordinate overlapping migrations before merging.
- Work from the pnpm workspace root. `pnpm run check` covers formatting, lint, types, unit tests and the production build. For release parity run `pnpm run test:container --browser` with Docker and stable Google Chrome. It uses disposable Postgres.
- Use Chrome DevTools MCP proactively to verify UI changes and diagnose browser or performance issues.
- Shared URLs encode concept IDs, step numbers and the selected scene separately. Preserve old links and detour/resume behaviour when editing `apps/web/app/journey.ts`.
- Treat diagram arrows, locations and labels as scientific claims. Check the supporting passage and scope in `packages/knowledge-base/src/content.ts`. See [the review policy](packages/knowledge-base/README.md) for editorial changes.
- `pnpm dev` provisions local Postgres and migrates as the owner. Only the restricted role runs the app. Keep hosted secrets out of builds, Terraform state and GitHub.
- Cloud Run terminates HTTPS. `apps/web/server.mjs` selects one trusted action origin at startup. Keep builds environment-independent.
- `pnpm run check:infra` uses mock plans. For provider changes outside Git, update the [security review](HOSTING.md#security-review) and run `pnpm run check:security` from a trusted checkout. Keep private details out of Git.
- Keep docs short and generate facts from code where practical. Run `pnpm run docs` after changing workspace dependencies, routes or catalog and journey counts.
- Before changing Turbo tasks, consult `node_modules/turbo/docs/README.md` for the installed version.

## Project priorities

Build the atlas for future commercial use and as an engineering showcase.

- Check nearby code and tests before editing and follow their conventions. See [architecture](README.md#architecture) for cross-package changes and [hosting](HOSTING.md) for security or deployment work.
- Prefer established Rust or Go tools when they improve speed without sacrificing coverage or maintainability.
- Manage infrastructure with Terraform. Prefer free tiers without compromising production security.
- Use subagents for independent work when useful, with separate worktrees for parallel edits.
