#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Fetches the release files CI needs from this repository's GHCR, so a job
# does not depend on a GitHub release download answering.
#
#   ci-tool.sh fetch <name> <version> <amd64|arm64> <output>
#   ci-tool.sh push                    copy every listed file into GHCR
#
# .github/ci-tools/tools.tsv lists each file with its SHA-256 and its release
# URL. fetch asks GHCR for the blob with that digest, falls back to the URL,
# and accepts neither unless the checksum matches, so the registry is a second
# place to get the same bytes and not something to trust.
#
# Exit 3 from fetch means the file is not listed. A caller that can verify a
# download another way may then do so.
#
# CI_TOOL_REPO     registry repository (default: ghcr.io/<this repository>/ci-tools)
# CI_TOOL_SCHEME   https, or http for the tests' local registry
# CI_TOOL_LIST     the list (default: .github/ci-tools/tools.tsv)
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
list="${CI_TOOL_LIST:-${root}/.github/ci-tools/tools.tsv}"
repository="${GITHUB_REPOSITORY:-jonathanagustin/uds-takserver}"
repo="${CI_TOOL_REPO:-ghcr.io/${repository,,}/ci-tools}"
scheme="${CI_TOOL_SCHEME:-https}"
host="${repo%%/*}"
path="${repo#*/}"
ARTIFACT_TYPE=application/vnd.uds-takserver.ci-tool.v1

say() { echo "ci-tool: $*" >&2; }

# Retries every failure. curl's --retry alone skips most status codes, and
# release downloads have failed jobs with one it skips (618).
get() {
  curl --fail --silent --show-error --location \
    --connect-timeout 10 --max-time 120 \
    --retry "${CI_TOOL_RETRIES:-4}" --retry-delay "${CI_TOOL_RETRY_DELAY:-3}" --retry-all-errors "$@"
}

row() {
  awk -F '\t' -v n="$1" -v v="$2" -v a="$3" '$1 == n && $2 == v && $3 == a {print $4 "\t" $5}' "${list}"
}

matches() {
  local sum
  sum="$(sha256sum "$2")"
  [[ "${sum%% *}" = "$1" ]]
}

# A registry answers a blob request only with a token, also for public
# repositories. The token request needs no credentials for a public one.
token() {
  get "${scheme}://${host}/token?scope=repository:${path}:pull&service=${host}" 2>/dev/null \
    | sed -n 's/.*"token" *: *"\([^"]*\)".*/\1/p'
}

from_mirror() {
  local sha="$1" output="$2" bearer
  bearer="$(token)" || return 1
  [[ -n "${bearer}" ]] || return 1
  # One try: a miss here is expected for a file not copied yet, and the
  # release URL is next.
  CI_TOOL_RETRIES=1 get --header "Authorization: Bearer ${bearer}" \
    --output "${output}" "${scheme}://${host}/v2/${path}/blobs/sha256:${sha}" 2>/dev/null
}

fetch() {
  local name="$1" version="$2" arch="$3" output="$4" found sha url
  found="$(row "${name}" "${version}" "${arch}")"
  if [[ -z "${found}" ]]; then
    say "${name} ${version} ${arch} is not in ${list#"${root}/"}"
    return 3
  fi
  sha="${found%%$'\t'*}"
  url="${found#*$'\t'}"
  if from_mirror "${sha}" "${output}"; then
    if matches "${sha}" "${output}"; then
      say "${name} ${version} ${arch} from ${repo}"
      return 0
    fi
    say "${repo} returned other bytes for ${name} ${version} ${arch}; using the release"
  else
    say "${name} ${version} ${arch} is not in ${repo}; using the release"
  fi
  rm -f "${output}"
  if ! get --output "${output}" "${url}"; then
    say "could not download ${name} ${version} ${arch} from the registry or the release"
    return 1
  fi
  if ! matches "${sha}" "${output}"; then
    rm -f "${output}"
    say "SHA-256 verification failed for ${name} ${version} ${arch}"
    return 1
  fi
  say "${name} ${version} ${arch} from the release"
}

# Needs oras and a login that can write packages. A file already in the
# registry is left alone: the digest is its identity, so there is nothing to
# update.
push() {
  local name version arch sha url file
  # Not local: the EXIT trap runs after this function's variables are gone.
  work="$(mktemp -d)"
  trap 'rm -rf -- "${work}"' EXIT
  while IFS=$'\t' read -r name version arch sha url; do
    [[ -z "${name}" || "${name}" = \#* ]] && continue
    file="${work}/${name}"
    if from_mirror "${sha}" "${file}" && matches "${sha}" "${file}"; then
      say "${name} ${version} ${arch} is already in ${repo}"
      continue
    fi
    rm -f "${file}"
    get --output "${file}" "${url}"
    if ! matches "${sha}" "${file}"; then
      say "SHA-256 verification failed for ${name} ${version} ${arch} from ${url}"
      return 1
    fi
    (cd "${work}" && oras push --artifact-type "${ARTIFACT_TYPE}" \
      "${repo}:${name}-${version}-${arch}" "${name}:application/octet-stream")
    say "copied ${name} ${version} ${arch} to ${repo}"
  done <"${list}"
}

case "${1:-}" in
  fetch)
    [[ $# -eq 5 ]] || { say "usage: ci-tool.sh fetch <name> <version> <arch> <output>"; exit 2; }
    fetch "$2" "$3" "$4" "$5"
    ;;
  push) push ;;
  *) say "usage: ci-tool.sh fetch <name> <version> <arch> <output> | push"; exit 2 ;;
esac
