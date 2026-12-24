# syntax=docker/dockerfile:1
FROM ghcr.io/pnpm/pnpm:12.30.1@sha256:3124aecab7198bf53e203bad0cb9bb21e07840bffaad6482737bc7ec28c4a448 AS pnpm
FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS build
COPY --from=pnpm /opt/pnpm/pnpm /usr/local/bin/pnpm
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/knowledge-base/package.json packages/knowledge-base/
COPY packages/visualisations/package.json packages/visualisations/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/typescript-config/package.json packages/typescript-config/

# Reuse downloaded packages while allowing deploy to verify registry metadata.
RUN pnpm install --frozen-lockfile
COPY packages/ packages/
COPY apps/web/ apps/web/
# Public hostname only. React Router compiles its HTTPS action allowlist into the server.
ARG PUBLIC_HOST
RUN pnpm --filter web run build
RUN pnpm --filter web deploy --prod --prefer-offline --frozen-lockfile --ignore-scripts /out

FROM gcr.io/distroless/nodejs26-debian13:nonroot@sha256:1999add58ac3e8267655ac284abb7a518edd4bc39c2d41fa77beb50844421661 AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/build ./build
USER 65532:65532
EXPOSE 8080
CMD ["/app/node_modules/@react-router/serve/bin.cjs", "./build/server/index.js"]
