#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Usage: k3d-load-image.sh <cluster> <image>...
#
# Loads local Docker images into a k3d cluster's server node and checks that
# each one is there.
#
# `k3d image import` copies a tarball into a shared volume and imports it from
# there. When that copy fails, k3d logs "failed to import images" and exits 0,
# so the job carries on and every pod that needs the image sits in
# ImagePullBackOff until the install times out. This streams the image
# straight into the node's containerd, retries, and fails if the image is not
# listed afterwards.
set -euo pipefail

cluster="${1:?cluster name}"
shift
[[ "$#" -ge 1 ]] || { echo "k3d-load-image: no image given" >&2; exit 2; }
node="k3d-${cluster}-server-0"
attempts="${K3D_LOAD_ATTEMPTS:-3}"

# containerd lists a Docker Hub style name with its registry and, for a
# single-segment name, the library/ prefix.
listed_name() {
  local image="$1" first="${1%%/*}"
  if [[ "${image}" != */* ]]; then
    echo "docker.io/library/${image}"
  elif [[ "${first}" == *.* || "${first}" == *:* || "${first}" == localhost ]]; then
    echo "${image}"
  else
    echo "docker.io/${image}"
  fi
}

present() {
  docker exec "${node}" ctr -n k8s.io images ls -q | grep -Fxq "$(listed_name "$1")"
}

for image in "$@"; do
  docker image inspect "${image}" > /dev/null
  loaded=0
  for attempt in $(seq 1 "${attempts}"); do
    if docker save "${image}" | docker exec -i "${node}" ctr -n k8s.io images import - > /dev/null \
      && present "${image}"; then
      loaded=1
      break
    fi
    echo "k3d-load-image: ${image} is not in ${node} after attempt ${attempt}" >&2
    sleep "$((attempt * 3))"
  done
  if [[ "${loaded}" != 1 ]]; then
    echo "k3d-load-image: could not load ${image} into ${node}" >&2
    exit 1
  fi
  echo "k3d-load-image: ${image} is in ${node}"
done
