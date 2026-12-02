# syntax=docker/dockerfile:1.29
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# TAK Server Federation Hub, built from the upstream/takserver submodule.
#
# This is a separate Dockerfile from ../docker/Dockerfile on purpose. That file
# builds the six TAK Server images, and their tags are keyed by its contents,
# so adding a stage there would rebuild and republish all six.
#
# The builder runs upstream's own packaging task,
# :takserver-package:federation-hub:constructFedhubDockerZip, and the runtime
# stage takes the jars and default configuration from what that task produced.
# The fedhub-image workflow publishes the image from main. fedhub/zarf.yaml
# packages it with charts/federation-hub.
#
# Both stages use the Temurin 17 image the TAK Server images use, pinned by
# the same digest. dhi.io needs a registry login to pull.
ARG BUILDER_IMAGE=dhi.io/eclipse-temurin:17-jdk-debian13-dev@sha256:ba4e18dd9a9854f57689a9f59169453df5ef5e8005ea72e5ac4a3222c9c37de5
ARG RUNTIME_IMAGE=dhi.io/eclipse-temurin:17-jdk-debian13-dev@sha256:ba4e18dd9a9854f57689a9f59169453df5ef5e8005ea72e5ac4a3222c9c37de5

FROM ${BUILDER_IMAGE} AS builder

USER 0

# :takserver-protobuf:applyGrpcPatch shells out to `patch`. python3 runs the
# third-party notice script below; neither is in the runtime image.
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        bash \
        ca-certificates \
        curl \
        diffutils \
        findutils \
        git \
        patch \
        python3 \
        unzip \
    && rm -rf /var/lib/apt/lists/*

ARG UPSTREAM_REF=5.7-RELEASE-14
# Commit and tree of the upstream/takserver submodule. There is no default, so
# a stale value cannot hide a bump.
ARG UPSTREAM_SHA
ARG UPSTREAM_TREE

WORKDIR /src

# TAK's src/build.gradle reads the version from `git describe`, and the
# submodule's .git is a pointer into the parent repository. Rebuild the
# checkout as one commit tagged with the release, and require its tree to be
# the upstream commit's tree. ../docker/Dockerfile does the same.
COPY --from=takserver-src . /src
RUN test -n "${UPSTREAM_SHA}" && test -n "${UPSTREAM_TREE}" \
    && rm -rf /src/.git \
    && git init -q /src \
    && git -C /src add -f -A \
    && test "$(git -C /src write-tree)" = "${UPSTREAM_TREE}" \
    && git -C /src -c user.name=build -c user.email=build@localhost \
        commit -q -m "TAK Server ${UPSTREAM_REF} (${UPSTREAM_SHA})" \
    && git -C /src -c user.name=build -c user.email=build@localhost \
        tag -a -m "${UPSTREAM_REF}" "${UPSTREAM_REF}" \
    && git -C /src checkout -q --detach \
    && test "$(git -C /src describe --exact-match HEAD)" = "${UPSTREAM_REF}"

# The same library version patch as the TAK Server image, from that build's
# directory, so there is one copy. It raises version pins in
# src/gradle.properties that have published security fixes, and changes one
# unit test this build does not run. ../docker/PATCHES.md is the record.
#
# netty-openssl-classes.patch goes with it. The version patch raises Netty to
# 4.1.137, and the hub compiles takserver-fig-core, which carries its own
# copies of three Netty TLS classes that do not compile against it. The patch
# brings those three to 4.1.137.
#
# transitive-library-floors.patch adds Bouncy Castle 1.70 and JUnit 4.13.1 to
# the version override in src/build.gradle, which covers every subproject,
# the hub's included. The remaining TAK Server patches change server code the
# hub does not use and are not applied here.
COPY --from=tak-build-support dependency-security-updates.patch netty-openssl-classes.patch transitive-library-floors.patch /tmp/
RUN git -C /src -c apply.whitespace=nowarn apply --check /tmp/dependency-security-updates.patch \
    && git -C /src -c apply.whitespace=nowarn apply /tmp/dependency-security-updates.patch \
    && git -C /src -c apply.whitespace=nowarn apply --check /tmp/netty-openssl-classes.patch \
    && git -C /src -c apply.whitespace=nowarn apply /tmp/netty-openssl-classes.patch \
    && git -C /src -c apply.whitespace=nowarn apply --check /tmp/transitive-library-floors.patch \
    && git -C /src -c apply.whitespace=nowarn apply /tmp/transitive-library-floors.patch \
    && test "$(git -C /src diff --name-only)" = "$(printf '%s\n' \
        src/build.gradle \
        src/gradle.properties \
        src/takserver-core/src/test/java/tak/server/KMLMissionServletTests.java \
        src/takserver-fig-core/src/main/java/io/netty/handler/ssl/OpenSslServerContext.java \
        src/takserver-fig-core/src/main/java/io/netty/handler/ssl/ReferenceCountedOpenSslClientContext.java \
        src/takserver-fig-core/src/main/java/io/netty/handler/ssl/ReferenceCountedOpenSslEngine.java)"

WORKDIR /src/src

ENV GRADLE_USER_HOME=/gradle \
    GRADLE_OPTS="-Dorg.gradle.daemon=false -Dorg.gradle.vfs.watch=false" \
    LANG=C.UTF-8

# The same Maven Central mirror script as the TAK Server image build, from
# that build's directory, so there is one copy.
COPY --from=tak-build-support maven-central-mirror.init.gradle /opt/maven-central-mirror.init.gradle
RUN --mount=type=cache,id=tak-gradle,target=/gradle,sharing=locked \
    ./gradlew --no-daemon --init-script /opt/maven-central-mirror.init.gradle -x test \
        :takserver-package:federation-hub:constructFedhubDockerZip \
    && zip="$(find takserver-package/federation-hub/build/distributions -name 'takserver-fedhub-docker-*.zip')" \
    && test -s "${zip}" \
    && unzip -q "${zip}" -d /tmp/fedhub \
    && mv /tmp/fedhub/takserver-fedhub-docker-*/tak/federation-hub /fedhub-root \
    && test -s /fedhub-root/jars/federation-hub-broker.jar \
    && test -s /fedhub-root/jars/federation-hub-policy.jar \
    && test -s /fedhub-root/jars/federation-hub-ui.war \
    && test -s /fedhub-root/jars/federation-hub-plugin-manager.jar \
    && test -s /fedhub-root/jars/federation-hub-manager.jar \
    && mkdir -p /licenses-root \
    && cp /src/LICENSE.md /src/LICENSE.txt /src/THIRDPARTY.md /src/INTENT.md /licenses-root/

# Upstream's THIRDPARTY.md does not cover what the archives bundle: most
# libraries are missing from it or listed at another version. The script reads
# the archives themselves, writes the list, and copies out each library's own
# license and notice files. It stops the build for a library with no license
# it can account for.
COPY third-party-notice.py third-party-licenses.tsv /opt/third-party/
RUN python3 /opt/third-party/third-party-notice.py /fedhub-root/jars \
        /opt/third-party/third-party-licenses.tsv /licenses-root/third-party \
    && test -s /licenses-root/third-party/THIRD-PARTY.md

FROM ${RUNTIME_IMAGE} AS federation-hub

USER 0

# The hub reads its keystore and truststores from certs/files and writes logs
# under its own directory. The paths it writes are owned by the unprivileged
# user the container runs as.
COPY --from=builder --chown=1000:1000 /fedhub-root/jars /opt/tak/federation-hub/jars
COPY --from=builder --chown=1000:1000 /fedhub-root/configs /opt/tak/federation-hub/configs
COPY --from=builder /licenses-root /licenses/takserver
COPY NOTICE.md /licenses/NOTICE.md
COPY --chmod=0755 supervise.sh /opt/tak/federation-hub/supervise.sh

# The hub writes its state to fixed paths next to its jars: the authorized
# administrators, the active policy and the saved policies. Each is a link
# into data/, so one volume mounted there holds everything that must survive
# a restart. Without a volume the links resolve inside the image.
RUN mkdir -p /opt/tak/federation-hub/logs /opt/tak/federation-hub/data/policies \
        /opt/tak/federation-hub/certs/files \
    && ln -s data/authorized_users.yml /opt/tak/federation-hub/authorized_users.yml \
    && ln -s data/ui_generated_policy.json /opt/tak/federation-hub/ui_generated_policy.json \
    && ln -s data/policies /opt/tak/federation-hub/policies \
    && chown -h 1000:1000 /opt/tak/federation-hub /opt/tak/federation-hub/logs \
        /opt/tak/federation-hub/data /opt/tak/federation-hub/data/policies \
        /opt/tak/federation-hub/certs /opt/tak/federation-hub/certs/files

ARG UPSTREAM_REF=5.7-RELEASE-14
ARG UPSTREAM_SHA
LABEL org.opencontainers.image.title="takserver-federation-hub" \
      org.opencontainers.image.description="TAK Server Federation Hub built from github.com/TAK-Product-Center/Server" \
      org.opencontainers.image.licenses="GPL-3.0-only" \
      org.opencontainers.image.version="${UPSTREAM_REF}" \
      org.opencontainers.image.revision="${UPSTREAM_SHA}" \
      org.opencontainers.image.source="https://github.com/jonathanagustin/uds-takserver"

# 9100 admin UI and API (client certificate), 9101 federation v1,
# 9102 federation v2. Ignite on 48500 stays on loopback.
EXPOSE 9100 9101 9102

ENV HOME=/tmp
WORKDIR /opt/tak/federation-hub
USER 1000:1000
ENTRYPOINT ["/opt/tak/federation-hub/supervise.sh"]
