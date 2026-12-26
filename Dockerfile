FROM ghcr.io/pnpm/pnpm:12.30.1@sha256:3124aecab7198bf53e203bad0cb9bb21e07840bffaad6482737bc7ec28c4a448 AS pnpm
# Dependabot updates this tag and digest together. CI reads the exact version here.
FROM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS node-base

# Distroless cc supplies the other shared libraries. Preserve libatomic's
# package metadata for Trivy and take Node before any project code runs.
FROM node-base AS runtime-files
RUN mkdir -p /runtime/usr/bin /runtime/usr/lib /runtime/usr/share/doc/node /runtime/usr/share/doc/libatomic1 /runtime/var/lib/dpkg/status.d \
 && cp /usr/local/bin/node /runtime/usr/bin/node \
 && cp /usr/local/LICENSE /runtime/usr/share/doc/node/LICENSE \
 && cp -L /usr/lib/*-linux-gnu/libatomic.so.1 /runtime/usr/lib/libatomic.so.1 \
 && cp /usr/share/doc/libatomic1/copyright /runtime/usr/share/doc/libatomic1/ \
 && dpkg-query -s libatomic1 > /runtime/var/lib/dpkg/status.d/libatomic1

FROM node-base AS build
COPY --from=pnpm /opt/pnpm/pnpm /usr/local/bin/pnpm
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/knowledge-base/package.json packages/knowledge-base/
COPY packages/visualisations/package.json packages/visualisations/
COPY packages/typescript-config/package.json packages/typescript-config/

# Reuse downloaded packages while allowing deploy to verify registry metadata.
RUN pnpm install --frozen-lockfile
COPY packages/ packages/
COPY apps/web/ apps/web/
RUN pnpm --filter web run build
RUN pnpm --filter web deploy --prod --prefer-offline --frozen-lockfile --ignore-scripts /out
# Local sources may be owner-only. Make the unbundled files readable by
# the nonroot runtime without changing permissions on their directories.
RUN chmod 0444 /out/package.json apps/web/server.mjs apps/web/scripts/migrate.ts \
    apps/web/app/schema.server.ts apps/web/app/table-policy.server.ts apps/web/app/database-ready.server.ts apps/web/drizzle/*/migration.sql \
 && chmod 0555 apps/web/drizzle apps/web/drizzle/*

FROM gcr.io/distroless/cc-debian13:nonroot@sha256:147226966a55b5d45e282d5c504872f2b0abcc2ef2a3a7eba44f8e175f872bdd AS runtime
COPY --from=runtime-files /runtime/ /
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/build ./build
COPY --from=build /app/apps/web/server.mjs ./
# Only the separate migration job mounts the direct database login.
COPY --from=build /app/apps/web/scripts/migrate.ts ./scripts/
COPY --from=build /app/apps/web/app/schema.server.ts /app/apps/web/app/table-policy.server.ts /app/apps/web/app/database-ready.server.ts ./app/
COPY --from=build /app/apps/web/drizzle ./drizzle
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/usr/bin/node"]
CMD ["./server.mjs"]
