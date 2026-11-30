# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Federation Hub image, built from the upstream/takserver submodule. The
# fedhub-image workflow publishes it from main, one image per architecture
# joined under the release tag. No Zarf package deploys it yet.
#
#   sha="$(git -C upstream/takserver rev-parse HEAD)"
#   tree="$(git -C upstream/takserver rev-parse 'HEAD^{tree}')"
#   UPSTREAM_SHA="$sha" UPSTREAM_TREE="$tree" \
#     docker buildx bake -f .github/container-and-chart/fedhub/docker-bake.hcl --load

variable "REPO" {
  default = "ghcr.io/jonathanagustin/uds-takserver"
}

variable "TAG" {
  default = "5.7-RELEASE-14"
}

variable "PLATFORM" {
  default = "linux/amd64"
}

variable "TAK_SRC" {
  default = "upstream/takserver"
}

variable "UPSTREAM_SHA" {
  default = ""
}

variable "UPSTREAM_TREE" {
  default = ""
}

group "default" {
  targets = ["takserver-federation-hub"]
}

target "takserver-federation-hub" {
  dockerfile = "Dockerfile"
  context    = ".github/container-and-chart/fedhub"
  target     = "federation-hub"
  contexts = {
    takserver-src     = TAK_SRC
    tak-build-support = ".github/container-and-chart/docker"
  }
  args = {
    UPSTREAM_REF  = TAG
    UPSTREAM_SHA  = UPSTREAM_SHA
    UPSTREAM_TREE = UPSTREAM_TREE
  }
  platforms = [PLATFORM]
  tags      = ["${REPO}/takserver-federation-hub:${TAG}"]
}
