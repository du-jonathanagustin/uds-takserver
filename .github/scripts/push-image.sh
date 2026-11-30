#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

set -euo pipefail

image="${1:?image reference is required}"
runtime="${2:-docker}"
errors="$(mktemp)"
trap 'rm -f -- "${errors}"' EXIT

for attempt in 1 2 3; do
  if "${runtime}" push "${image}" 2>"${errors}"; then
    cat "${errors}" >&2
    exit 0
  else
    status=$?
  fi
  cat "${errors}" >&2
  if [[ "${image}" != ghcr.io/* || "${attempt}" == 3 ]] ||
     ! grep -Fqx 'unknown blob' "${errors}"; then
    exit "${status}"
  fi
  echo "GHCR returned unknown blob for ${image}; retrying upload (${attempt}/2)." >&2
  sleep "$((attempt * 5))"
done
