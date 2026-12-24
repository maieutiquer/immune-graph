# Immune Graph

An interactive introductory immunology atlas. This prototype follows one protein through B-cell capture, processing and presentation to a helper T cell. A five-step journey ends with a question and feedback. Independent scientific review is pending.

## Run locally

Use Node.js 24.11+ and npm 11.12.1. Run commands from the workspace root. No credentials or database are needed.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The default is [localhost:5173](http://localhost:5173/). Compare [vector art](http://localhost:5173/?art=vector), the [lymph node](http://localhost:5173/?view=anatomy&topic=location) and the [molecular contact](http://localhost:5173/?step=4).

- Select a cell, relationship or label. Open **View evidence** for the relevant passages and limitations.
- Search for **BCR** or **CD4** with the search button or Cmd/Ctrl+K. Tab and Enter work on diagram labels.
- Use **Resume journey** after a detour. Share links preserve the step, view, artwork and selected concept. They always open the currently published content. Zoom, pan and quiz attempts are local to the session.

## Architecture

Turborepo runs npm workspaces with one lockfile. The web app uses React Router 8 framework mode, React 19, TypeScript, Vite and a Node server packaged for Google Cloud Run. See [how the starters were generated and adapted](./docs/scaffolding.md). [The home route](./apps/web/app/routes/home.tsx) loads the catalog and checks quiz submissions on the server. Client-side navigation reuses the loaded catalog. There are no user accounts or saved answers.

| File | Responsibility |
| --- | --- |
| [content.ts](./packages/knowledge-base/src/content.ts) | Thirteen searchable concepts, eight linked claims, sources and limitations |
| [Model](./packages/knowledge-base/src/model.ts) and [validation](./packages/knowledge-base/src/validate.ts) | Scientific record types and evidence checks |
| [journey.ts](./apps/web/app/journey.ts) | Steps, answer options and shareable URL state |
| [Canvas.tsx](./apps/web/app/Canvas.tsx) | View controls, pan and zoom |
| [Network.tsx](./packages/visualisations/src/Network.tsx) and [Detail.tsx](./packages/visualisations/src/Detail.tsx) | Interactive network, anatomical and molecular SVGs |
| [Artwork notes](./docs/artwork.md) | Illustration sources, SVG alternatives and prompts |
| [Dockerfile](./Dockerfile) and [hosting guide](./HOSTING.md) | Local container, production setup, cost controls and manual deployment |
| [Infrastructure](./infrastructure/terraform/README.md) | Terraform bootstrap, Cloud Run, monitoring and recovery |
| [CI and releases](./docs/pipeline.md) | GitHub checks, keyless releases and rollback |

## Verify

```sh
npm run check
npx playwright install chromium
npm run test:e2e
npm run test:container
npm run check:infra
```

The check command runs formatting checks, lint, type checking, unit tests and the production build. Use `npm run typecheck`, `npm test` or `npm run lint` for focused checks. The [first push to main](./docs/pipeline.md#first-push) runs CI without Google Cloud credentials.

The browser tests start the production preview on port 4173. Stop any previous preview on that port before testing a new build. The tests cover the journey, evidence, search, sharing, vector artwork and quiz retries on desktop and emulated mobile Chromium. Use `npm run format` to format the source.

The container check requires Docker. Add `-- --browser` to run Playwright against the Linux image. The infrastructure check requires Terraform 1.17.3 and downloads the pinned provider. These checks do not publish anything. Use the [release guide](./HOSTING.md) for Google Cloud setup.

Structural checks cannot establish scientific accuracy. This first iteration uses a small curated catalog, schematic stills and current-version links. Revision archives, public correction intake and a formal editorial workflow remain future work.
