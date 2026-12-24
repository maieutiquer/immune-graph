# syntax=docker/dockerfile:1
# React Router's Node starter, adapted for npm workspaces.
FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/knowledge-base/package.json packages/knowledge-base/
COPY packages/visualisations/package.json packages/visualisations/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/typescript-config/package.json packages/typescript-config/

FROM manifests AS production-dependencies
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --omit=optional --ignore-scripts --no-audit --no-fund

FROM manifests AS build
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY packages/ packages/
COPY apps/web/ apps/web/
# Public hostname only. React Router compiles its HTTPS action allowlist into the server.
ARG PUBLIC_HOST
RUN npm run build -w web

FROM gcr.io/distroless/nodejs26-debian13:nonroot@sha256:1999add58ac3e8267655ac284abb7a518edd4bc39c2d41fa77beb50844421661 AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
WORKDIR /app/apps/web
COPY --from=production-dependencies /app/node_modules /app/node_modules
COPY --from=build /app/apps/web/package.json ./
COPY --from=build /app/apps/web/build ./build
USER 65532:65532
EXPOSE 8080
CMD ["/app/node_modules/@react-router/serve/bin.cjs", "./build/server/index.js"]
