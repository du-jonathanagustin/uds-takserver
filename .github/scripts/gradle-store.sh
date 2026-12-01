#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Keeps the TAK Server build's Gradle dependencies as one OCI artifact, so a
# build can fetch them from the registry once and not from Maven repositories.
#
#   gradle-store.sh install <directory>   download a pinned oras into <directory>
#   gradle-store.sh pull <gradle-home>    fill <gradle-home> from the store
#   gradle-store.sh push <gradle-home>    publish <gradle-home>/caches
#
# STORE_REF names the artifact, for example
#   ghcr.io/<owner>/<repo>/takserver-gradle-store:<upstream commit>-<arch>
# The commit is the TAK Server source pin: its dependencies change only when
# the pin does. ORAS is the oras binary (default: oras on PATH).
#
# pull never fails a build. A warm Gradle home is left alone, and a missing or
# unreadable store means a cold build from the Maven repositories. push skips
# when the tag already exists, so the store for one pin is written once.
set -euo pipefail

# Checksums are from the release's oras_<version>_checksums.txt.
ORAS_VERSION=1.4.0
ORAS_SHA256_amd64=d8e1dce2fd8ce996f1d901845b688eb0cf505a6082897606f053825bb47935d1
ORAS_SHA256_arm64=0791fc200831563e498638d30e8ee8aac20ad1da2610760120fe3f770e12a8a4
ARTIFACT_TYPE=application/vnd.uds-takserver.gradle-store.v1
ARCHIVE=gradle-caches.tar.gz

oras() { "${ORAS:-oras}" "$@"; }

# The registry flag is only for tests against a local plain-HTTP registry.
plain() {
  if [[ "${STORE_PLAIN_HTTP:-}" = "true" ]]; then printf '%s\n' --plain-http; fi
}

install() {
  local directory="$1" arch sum
  case "$(uname -m)" in
    x86_64) arch=amd64; sum="${ORAS_SHA256_amd64}" ;;
    aarch64 | arm64) arch=arm64; sum="${ORAS_SHA256_arm64}" ;;
    *) echo "gradle-store: unsupported architecture $(uname -m)" >&2; return 1 ;;
  esac
  mkdir -p "${directory}"
  # GitHub answers some release downloads with a status curl's --retry alone
  # does not retry (618 seen in CI), so retry every failure.
  curl --fail --silent --show-error --location --retry 5 --retry-all-errors --retry-delay 5 \
    --connect-timeout 10 --max-time 120 \
    -o "${directory}/oras.tar.gz" \
    "https://github.com/oras-project/oras/releases/download/v${ORAS_VERSION}/oras_${ORAS_VERSION}_linux_${arch}.tar.gz"
  echo "${sum}  ${directory}/oras.tar.gz" | sha256sum -c - >/dev/null
  tar -xzf "${directory}/oras.tar.gz" -C "${directory}" oras
  rm "${directory}/oras.tar.gz"
}

pull() (
  local home="$1" work
  : "${STORE_REF:?STORE_REF is required}"
  if [[ -d "${home}/caches" ]]; then
    echo "gradle-store: ${home} is already warm"
    return 0
  fi
  mkdir -p "${home}"
  work="$(mktemp -d "${home}/.gradle-store.XXXXXXXX")"
  trap 'rm -rf -- "${work}"' EXIT
  # shellcheck disable=SC2046  # plain prints one flag or nothing.
  if ! oras pull $(plain) --output "${work}" "${STORE_REF}" >/dev/null 2>"${work}/error"; then
    echo "gradle-store: no store at ${STORE_REF}; this build fetches from Maven"
    sed -n '1,3s/^/gradle-store:   /p' "${work}/error"
    return 0
  fi
  if [[ ! -s "${work}/${ARCHIVE}" ]]; then
    echo "gradle-store: ${STORE_REF} has no ${ARCHIVE}; this build fetches from Maven"
    return 0
  fi
  mkdir "${work}/restore"
  if ! tar -xzf "${work}/${ARCHIVE}" -C "${work}/restore" ||
     [[ ! -d "${work}/restore/caches" || -L "${work}/restore/caches" ]] ||
     ! mv -T -n -- "${work}/restore/caches" "${home}/caches"; then
    echo "gradle-store: could not restore ${STORE_REF}; this build fetches from Maven"
    return 0
  fi
  echo "gradle-store: cache available at ${home}/caches"
)

push() {
  local home="$1" work
  : "${STORE_REF:?STORE_REF is required}"
  if [[ ! -d "${home}/caches" ]]; then
    echo "gradle-store: ${home}/caches does not exist; nothing to publish" >&2
    return 1
  fi
  # shellcheck disable=SC2046
  if oras manifest fetch $(plain) "${STORE_REF}" >/dev/null 2>&1; then
    echo "gradle-store: ${STORE_REF} already exists"
    return 0
  fi
  work="$(mktemp -d)"
  # Lock files and the garbage-collection marker belong to one Gradle process.
  tar -czf "${work}/${ARCHIVE}" -C "${home}" \
    --exclude='*.lock' --exclude='gc.properties' caches
  # oras records the file name as given, so push from the archive's directory.
  # shellcheck disable=SC2046
  (cd "${work}" && oras push $(plain) --artifact-type "${ARTIFACT_TYPE}" \
    "${STORE_REF}" "${ARCHIVE}:application/gzip" >/dev/null)
  rm -rf "${work}"
  echo "gradle-store: published ${STORE_REF}"
}

case "${1:-}" in
  install | pull | push)
    [[ $# -eq 2 ]] || { echo "usage: gradle-store.sh $1 <directory>" >&2; exit 2; }
    "$1" "$2"
    ;;
  *)
    echo "usage: gradle-store.sh install|pull|push <directory>" >&2
    exit 2
    ;;
esac
