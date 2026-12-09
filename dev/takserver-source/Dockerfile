# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
ARG TAK_RUNTIME_FLAVOR=upstream
FROM eclipse-temurin:17-jammy@sha256:8fa8154a51eb54bcc7d2579576ed1003beeb81e1efd6b9b2e2bee92d3e42ece3 AS upstream

RUN apt-get update && \
    apt-get install -y --no-install-recommends emacs-nox net-tools netcat vim nmon python3-lxml && \
    apt-get clean

FROM cgr.dev/defenseunicorns.com/jdk-fips:openjdk-17-dev@sha256:d5cfb487cd46b4ed23d8cb21e46214c9fcd1088a5299bd37947cd8dae41647d6 AS unicorn
USER 0
RUN apk add --no-cache bash coreutils findutils grep procps sed
# Preserve Chainguard's provider module path when the chart sets JAVA_TOOL_OPTIONS.
ENV JDK_JAVA_OPTIONS="${JDK_JAVA_OPTIONS} ${JAVA_TOOL_OPTIONS}" JAVA_TOOL_OPTIONS=""

FROM ${TAK_RUNTIME_FLAVOR} AS runtime
WORKDIR /opt/tak
COPY tak /opt/tak
COPY source-notices /opt/tak/source-notices
# TAK otherwise copies this default into the application directory on startup.
RUN cp /opt/tak/TAKIgniteConfig.example.xml /opt/tak/TAKIgniteConfig.xml && \
    install -d -g 0 -m 0775 /opt/tak/data /opt/tak/conf /opt/tak/work && \
    sed -i -E 's@(-D(io\.netty\.tmpdir|java\.io\.tmpdir|io\.netty\.native\.workdir)=)/opt/tak @\1/opt/tak/work @g' /opt/tak/setenv.sh && \
    mv /opt/tak/configureInDocker.sh /opt/tak/configureInDocker.upstream.sh && \
    chgrp -R 0 /opt/tak/logs && chmod -R g+rwX /opt/tak/logs

# The chart mounts a writable data volume at this path.
ENV IGNITE_WORK_DIR=/opt/tak/data/ignite

COPY --chmod=0755 configure-in-docker.sh /opt/tak/configureInDocker.sh

ENTRYPOINT ["/bin/bash", "/opt/tak/docker_entrypoint.sh"]
