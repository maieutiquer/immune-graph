# Immune Graph

- Work from the pnpm workspace root. `pnpm run check` covers formatting, lint, types, unit tests and the production build. For UI changes, `pnpm run test:e2e` starts its own preview on port 4173.
- Shared URLs encode concept IDs, step numbers and the selected scene separately. Preserve old links and detour/resume behaviour when editing `apps/web/app/journey.ts`.
- Treat diagram arrows, locations and labels as scientific claims. Check the supporting passage and scope in `packages/knowledge-base/src/content.ts`. See [the review policy](packages/knowledge-base/README.md) for editorial changes.
- Cloud Run terminates HTTPS. `PUBLIC_HOST` is one exact hostname compiled into the image. Test origin changes with `pnpm run test:container`.
- `pnpm run check:infra` uses mock plans. For live changes, see [HOSTING.md](HOSTING.md).
- Run `pnpm run docs` to refresh the generated README architecture section after changing workspace dependencies, routes or catalog and journey counts.
- Before changing Turbo tasks, consult `node_modules/turbo/docs/README.md` for the installed version.
