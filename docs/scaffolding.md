# How the workspace was generated

These commands record the initial setup in disposable directories. For day-to-day use, run `npm ci` and `npm run dev` at the root. The lockfile is the record of installed dependencies.

## Workspaces

[Create Turbo](https://turborepo.dev/docs/getting-started/installation) supplied the monorepo, task graph, shared TypeScript and ESLint configurations and React package. The workspace generator added the knowledge base.

```sh
npx --yes create-turbo@2.11.17 immune-graph --package-manager npm --skip-install --no-git
cd immune-graph
turbo gen workspace --type package --empty --name @repo/knowledge-base --destination packages/knowledge-base
```

The workspace generator used Turbo 2.11.17 with no initial dependencies. The knowledge base started with `tsc --init` using TypeScript 7.1.2, then inherited the shared base. The scientific model and validation are modules within this package. The starter UI workspace became `@repo/visualisations`. Both packages export source TypeScript consumed by Vite. The unused demo apps and Next.js presets were removed.

The shared ESLint configuration uses the starter's Babel parser with explicit TS and TSX matching and JSX support. TypeScript handles undefined and unused bindings for those files. ESLint was updated to 10.17.0 after auditing the starter dependencies.

## React Router and Docker

[React Router's framework starter](https://reactrouter.com/start/framework/installation) supplied the route layout, Node serving stack, TypeScript and Vite settings and a multi-stage Dockerfile.

```sh
npx --yes create-react-router@8.5.5 router8 --template remix-run/react-router-templates/default --package-manager npm --no-install --no-git-init --no-agent-skills --yes --no-motion
```

The initial prototype applied Cloudflare's initializer to a copy of that starter. The current app uses the original Node target, local fonts and atlas CSS. The Worker plugin and deployment CLI were removed. The [server entry](../apps/web/app/entry.server.tsx) was generated with `react-router reveal entry.server` and adapted for per-response script nonces and structured error logging. React Router type generation runs during type checking.

The [Dockerfile](../Dockerfile) builds from the workspace root with a single lockfile, separate production dependencies and a non-root distroless runtime. The [deployment guide](../HOSTING.md) explains the exact production hostname and Terraform flow.

## Browser tests

The [Playwright initializer](https://playwright.dev/docs/intro) ran in a separate directory with a temporary npm manifest. The resolved initializer was create-playwright 1.17.139.

```sh
npm init -y
npm init playwright@latest --yes -- --lang TypeScript --quiet --no-browsers
```

The generated configuration now runs the atlas specs against a fresh production preview on port 4173 in desktop and mobile Chromium. Node unit tests run separately. Turbo caches the build and always reruns browser tests.
