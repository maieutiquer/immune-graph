# The build helper supplies the digest-pinned PostgreSQL image from Compose.
ARG POSTGRES=scratch
FROM ${POSTGRES}
RUN apk add --no-cache age=1.4.0-r0 curl=8.24.0-r0 jq=1.8.2-r0
COPY --chmod=0555 export.sh upload.sh /recovery/
USER postgres
ENTRYPOINT ["/bin/bash", "/recovery/upload.sh"]
CMD []
