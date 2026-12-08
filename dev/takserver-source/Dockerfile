# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
FROM eclipse-temurin:17-jammy@sha256:8fa8154a51eb54bcc7d2579576ed1003beeb81e1efd6b9b2e2bee92d3e42ece3

RUN apt-get update && \
    apt-get install -y --no-install-recommends emacs-nox net-tools netcat vim nmon python3-lxml && \
    apt-get clean

COPY tak /opt/tak
COPY source-notices /opt/tak/source-notices
RUN chgrp -R 0 /opt/tak/logs && chmod -R g+rwX /opt/tak/logs

ENTRYPOINT ["/bin/bash", "/opt/tak/docker_entrypoint.sh"]
