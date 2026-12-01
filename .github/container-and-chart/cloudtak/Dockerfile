# syntax=docker/dockerfile:1.29
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# CloudTAK, built from the upstream/cloudtak submodule.
#
# `cloudtak-upstream` is CloudTAK's own Dockerfile built from that submodule
# with no changes (see docker-bake.hcl). That image keeps the compilers, the
# web app's node_modules, and the API's dev dependencies it built with, about
# 2.2 GB. This file copies the built API and web app onto the same nginx
# release on a hardened base with only the runtime packages, and changes how
# the container starts: nginx and node run as uid 101, and every file
# written at runtime goes under /tmp, so the pod can run with a read-only
# root filesystem.
# cloudtak-upstream is not a registry image. docker-bake.hcl builds
# upstream/cloudtak's Dockerfile unchanged and passes it in as a named
# build context. This file copies from that context, the same way the TAK
# image copies from takserver-src. A FROM line would be an image reference.
# Scorecard would then require a registry digest, and that digest would
# not be the submodule build.
#
# npm prune needs npm. This is the same node:26-alpine3.24 tag upstream
# copies into its image, pinned by the multi-arch index digest. Renovate
# updates the digest when the tag moves.
FROM node:26-alpine3.24@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS built
COPY --from=cloudtak-upstream /home/etl/api /home/etl/api
WORKDIR /home/etl/api
# dependency-overrides.json raises npm libraries that have published security
# fixes, in npm's own "overrides" format. npm install resolves the tree again
# with them, and the verify step fails the build unless every listed library
# is at exactly the listed version. PATCHES.md says what each entry is for.
# This runs before the prune below, which removes what the install restores.
COPY apply-overrides.mjs dependency-overrides.json /tmp/overrides/
RUN node /tmp/overrides/apply-overrides.mjs apply . /tmp/overrides/dependency-overrides.json \
 && npm install --omit=dev --ignore-scripts --no-audit --no-fund \
 && node /tmp/overrides/apply-overrides.mjs verify . /tmp/overrides/dependency-overrides.json \
 && rm -rf /tmp/overrides

# The API's package.json lists tsx and drizzle-kit as dependencies, and
# @openaddresses/batch-generic names drizzle-kit as a peer, so npm keeps
# them after the prune. The API runs the compiled dist/index.js with plain
# node and applies its migrations through drizzle-orm, so nothing loads them
# at runtime. Between them they carry three esbuild Go binaries, which image
# scanners report for the Go standard library they were built with. Remove
# them, and fail the build if an esbuild binary is left.
RUN npm prune --omit=dev \
 && rm -rf node_modules/tsx node_modules/drizzle-kit node_modules/esbuild \
      node_modules/@esbuild node_modules/@esbuild-kit \
      node_modules/.bin/tsx node_modules/.bin/drizzle-kit node_modules/.bin/esbuild \
 && left="$(find node_modules -type f -name esbuild)" \
 && if [ -n "${left}" ]; then \
      echo "esbuild is still in the API's node_modules: ${left}" >&2; exit 1; \
    fi

# Runtime base: Docker Hardened Images nginx on Alpine 3.24, pinned by the
# multi-arch index digest. Upstream's Dockerfile uses nginx:alpine3.24 from
# Docker Hub; this is the same nginx release line and the same Alpine release.
# The -dev variant is used because start.sh needs a shell and the packages
# below come from apk. dhi.io needs a registry login, so Renovate cannot move
# this digest; update it by hand with
#   docker buildx imagetools inspect dhi.io/nginx:1-alpine3.24-dev
FROM dhi.io/nginx:1-alpine3.24-dev@sha256:4977565630ae9da307e79bf6670dfec29ce1d39c34a7e2233ee266ecaef43b81
# The hardened image's nginx user is uid 65532. The chart, the tests and
# existing volumes all use uid 101, the nginx uid of the Docker Hub image, so
# that uid keeps a passwd entry here.
#
# The hardened image has no /etc/alpine-release. node-gyp-build decides between
# a package's glibc and musl prebuilds by whether that file exists, so without
# it @datadog/pprof loads its glibc build and the API exits at startup with a
# relocation error (arm64: ld-linux-aarch64.so.1 not found). The file is what
# the Docker Hub Alpine images carry.
# hadolint ignore=DL3018
RUN apk add --no-cache bash nodejs-current openssl \
 && addgroup -g 101 -S cloudtak \
 && adduser -u 101 -S -D -H -h /tmp -G cloudtak cloudtak \
 && if [ ! -f /etc/alpine-release ]; then printf '3.24\n' > /etc/alpine-release; fi
COPY --from=built /home/etl/api /home/etl/api
COPY --from=cloudtak-upstream /home/etl/app/dist /home/etl/app/dist
# Fail the build if a native module cannot load on this base. These two ship
# prebuilt binaries and pick one by C library, which is what broke above. The
# check runs on the build platform, so each architecture checks its own.
RUN node -e "const m = '/home/etl/api/node_modules/'; require(m + '@datadog/pprof'); require(m + 'sharp')"
# node-tak 12.31.1 (CloudTAK v13.112.3's lock) drops the TLS error listener
# if 'end' arrives first. Fail the build if that handler is not the expected one.
COPY patch-node-tak.mjs /tmp/patch-node-tak.mjs
RUN node /tmp/patch-node-tak.mjs /home/etl/api/node_modules/@tak-ps/node-tak/dist/index.js \
 && rm /tmp/patch-node-tak.mjs

# The upstream license file and this project's notice of modification travel
# with the image. cloudtak-src is the submodule work tree (docker-bake.hcl).
COPY --from=cloudtak-src LICENSE /licenses/cloudtak/LICENSE
COPY NOTICE.md /licenses/NOTICE.md

ARG CLOUDTAK_VERSION
ARG UPSTREAM_SHA
LABEL org.opencontainers.image.title="cloudtak" \
      org.opencontainers.image.description="CloudTAK browser map client built from github.com/dfpc-coe/CloudTAK" \
      org.opencontainers.image.licenses="AGPL-3.0-only" \
      org.opencontainers.image.version="${CLOUDTAK_VERSION}" \
      org.opencontainers.image.revision="${UPSTREAM_SHA}" \
      org.opencontainers.image.source="https://github.com/jonathanagustin/uds-takserver"

COPY --chmod=0755 start.sh /home/etl/uds/start.sh
COPY --chmod=0644 render-nginx-conf.mjs bootstrap.mjs bootstrap-server.mjs basemap.mjs /home/etl/uds/
COPY --chmod=0644 nginx-sso.conf nginx-sso-head.conf /home/etl/uds/
# Next to dist/ and node_modules/ so its imports resolve like CloudTAK's.
COPY --chmod=0644 sso.mjs /home/etl/api/uds-sso.mjs
COPY --chmod=0644 sso-fetch.mjs /home/etl/api/sso-fetch.mjs
# --import runs uds-tak-error-guard.mjs. It imports tak-error-guard.mjs
# from the same directory and @tak-ps/node-tak from node_modules here.
COPY --chmod=0644 tak-error-guard.mjs uds-tak-error-guard.mjs /home/etl/api/

# The hardened Alpine base lacks the release marker node-gyp-build uses
# to detect musl. Select the musl native prebuilds explicitly.
ENV HOME=/tmp LIBC=musl
WORKDIR /home/etl/api
USER 101:101
# Check the profiler with the final Node runtime and UID on each architecture.
RUN node -e 'require("@datadog/pprof")'
CMD ["/home/etl/uds/start.sh"]
