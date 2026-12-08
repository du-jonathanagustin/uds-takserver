# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
ARG JAVA_IMAGE
FROM ${JAVA_IMAGE}

RUN apt-get update && \
    apt-get install -y --no-install-recommends emacs-nox net-tools netcat vim nmon python3-lxml && \
    apt-get clean

COPY tak /opt/tak
RUN chgrp -R 0 /opt/tak/logs && chmod -R g+rwX /opt/tak/logs

ENTRYPOINT ["/bin/bash", "/opt/tak/docker_entrypoint.sh"]
