# Immune Routes

A solo developer directs the project. AI agents write, review and test all code. Use frontier models exclusively, including for subagents.

- Use Conventional Commits and [release notes](docs/release.md#commits-and-production-release-notes). Check the committed branch with `pnpm run check:commits origin/main`.
- Work from the pnpm workspace root. `pnpm run check` covers formatting, lint, types, unit tests and the production build. For release parity run `pnpm run test:container --browser` with Docker and stable Google Chrome. It uses disposable Postgres.
- Use Chrome DevTools MCP proactively to verify UI changes and diagnose browser or performance issues.
- Shared URLs encode concept IDs, step numbers and the selected scene separately. Preserve old links and detour/resume behaviour when editing `apps/web/app/journey.ts`.
- Treat diagram arrows, locations and labels as scientific claims. Check the supporting passage and scope in `packages/knowledge-base/src/content.ts`. See [the review policy](packages/knowledge-base/README.md) for editorial changes.
- `pnpm dev` provisions local Postgres and migrates as the owner. Only the restricted role runs the app. Keep hosted secrets out of builds, Terraform state and GitHub.
- Cloud Run terminates HTTPS. `apps/web/server.mjs` selects one trusted action origin at startup. Keep builds environment-independent.
- `pnpm run check:infra` uses mock plans. For provider changes outside Git, update the [security review](HOSTING.md#security-review) and run `pnpm run check:security` from a trusted checkout. Keep private details out of Git.
- In sensitive PRs, record independent review against the final commit or state its absence. Leave production approval to the operator. Track paid-launch prerequisites in [docs/launch.md](docs/launch.md).
- Keep agent instructions terse and project-specific. Skip tool tutorials. Show engineering decisions and evidence in the README. Run `pnpm run docs` after changing workspace dependencies, routes or catalog and journey counts.
- Before changing Turbo tasks, consult `node_modules/turbo/docs/README.md` for the installed version.

## UI

- Reuse the local shadcn components in `apps/web/app/components/ui` and the native `Dialog` in `Controls.tsx`. Add shared variants before repeating utilities. Mark row and index icons with `data-icon="inline-start"` or `"inline-end"`. Review registry diffs and preserve local behaviour.
- Use Tailwind and semantic tokens from `theme.css`. Map shadcn variables via `@theme inline`. Keep diagram colours, geometry and motion in their own CSS or SVG. Leave Preflight off. Check narrow screens, keyboard focus and reduced motion.

## Project priorities

Build the atlas for future commercial use and as an engineering showcase.

- Check nearby code and tests before editing and follow their conventions. See [architecture](README.md#architecture) for cross-package changes and [hosting](HOSTING.md) for security or deployment work.
- Prefer established Rust or Go tools when they improve speed without sacrificing coverage or maintainability.
- Manage infrastructure with Terraform. Prefer free tiers without compromising production security.

## Parallel worktrees

- Keep all required checks green. Rebase a PR onto current main before merging if changes overlap in behavior, shared interfaces, dependencies or migrations. Leave unrelated branches alone. Pause merges if main CI fails until it passes again.
- Delegate independent tasks when useful. Use one Git worktree per parallel edit and coordinate overlapping migrations.
- Use the pinned Node version and run `pnpm install --frozen-lockfile` per checkout. Never copy `node_modules` or `.env.postgres`.
- Use root pnpm scripts for service isolation. Leave ports and `IMAGE` unset, use the printed localhost URL and run browser suites sequentially within each checkout.
- Stop only your own services. `pnpm db:stop` preserves data. Run `pnpm db:remove` before deleting a linked worktree only if its database is disposable.
