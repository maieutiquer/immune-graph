# The build helper supplies the digest-pinned PostgreSQL image from Compose.
ARG POSTGRES=scratch
FROM ${POSTGRES}
# We run the client tools directly as postgres. Only the upstream server
# entrypoint needs gosu to drop privileges.
RUN rm -f /usr/local/bin/gosu && apk add --no-cache \
    age=1.4.0-r0 curl=8.24.0-r0 jq=1.8.2-r0 \
    busybox=1.38.0-r13 busybox-binsh=1.38.0-r13 ssl_client=1.38.0-r13 \
    krb5-libs=1.22.5-r0
COPY --chmod=0555 export.sh upload.sh /recovery/
USER postgres
ENTRYPOINT ["/bin/bash", "/recovery/upload.sh"]
CMD []
