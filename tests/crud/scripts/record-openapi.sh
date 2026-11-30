#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Record the API surface of a running TAK Server as tests/crud/openapi/<version>.json.
#
# The server publishes its own OpenAPI document at /v3/api-docs. The suite
# generates its surface tests from the recorded copy, and version.spec.ts fails
# when the live server and the recorded copy disagree. Record from a server
# built from this repository's upstream/takserver submodule, never from a
# binary obtained elsewhere.
#
# Authentication follows the suite:
#   TAK_CLIENT_CERT + TAK_CLIENT_KEY  admin certificate against TAK_CERT_URL (8443)
#   TAK_ADMIN_PASSWORD                password grant against TAK_BASE_URL (8446)
#
# Usage:
#   tests/crud/scripts/record-openapi.sh             # name the file after the live version
#   tests/crud/scripts/record-openapi.sh 5.7-RELEASE-14   # and require the server to be that version
set -euo pipefail

expected="${1:-}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
out_dir="${here}/openapi"

die() { printf 'record-openapi: %s\n' "$*" >&2; exit 1; }
say() { printf 'record-openapi: %s\n' "$*"; }

command -v curl >/dev/null || die "curl is required"
command -v python3 >/dev/null || die "python3 is required"

# -k because a TAK Server presents its own generated PKI.
if [[ -n "${TAK_CLIENT_CERT:-}" && -n "${TAK_CLIENT_KEY:-}" ]]; then
  api="${TAK_CERT_URL:-https://takserver-api.uds.dev}"
  auth=(--cert "${TAK_CLIENT_CERT}" --key "${TAK_CLIENT_KEY}")
  say "using the admin client certificate against ${api}"
else
  api="${TAK_BASE_URL:-https://localhost:8446}"
  [[ -n "${TAK_ADMIN_PASSWORD:-}" ]] || die "set TAK_CLIENT_CERT and TAK_CLIENT_KEY, or TAK_ADMIN_PASSWORD"
  say "requesting an access token from ${api}/oauth/token"
  token="$(curl -sS -k --fail-with-body \
    --data-urlencode "grant_type=password" \
    --data-urlencode "username=${TAK_ADMIN_USERNAME:-admin}" \
    --data-urlencode "password=${TAK_ADMIN_PASSWORD}" \
    "${api}/oauth/token" \
    | python3 -c 'import json,sys; print(json.load(sys.stdin).get("access_token") or "")')"
  [[ -n "${token}" ]] || die "oauth/token did not return an access_token"
  auth=(-H "Authorization: Bearer ${token}")
fi
api="${api%/}"

fetch() { curl -sS -k --fail-with-body "${auth[@]}" "${api}$1"; }

live="$(fetch /Marti/api/version | tr -d '\r\n' | sed 's/^ *//;s/ *$//')"
[[ -n "${live}" ]] || die "GET /Marti/api/version returned nothing"
say "server reports: ${live}"

lower() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }
if [[ -n "${expected}" && "$(lower "${expected}")" != "$(lower "${live}")" ]]; then
  die "expected TAK ${expected} but the server reports ${live}"
fi

out="${out_dir}/$(lower "${live}").json"
tmp="$(mktemp)"
trap 'rm -f "${tmp}"' EXIT
fetch /v3/api-docs > "${tmp}"

python3 - "${tmp}" "${out}" <<'PY'
import json
import sys

source, dest = sys.argv[1:]
with open(source, encoding="utf-8") as handle:
    doc = json.load(handle)
if "openapi" not in doc:
    sys.exit("record-openapi: response is not an OpenAPI document (no `openapi` key)")
paths = doc.get("paths", {})
methods = {"get", "post", "put", "delete", "patch"}
operations = sum(1 for item in paths.values() for method in item if method in methods)
if operations < 100:
    sys.exit(f"record-openapi: only {operations} operations in {len(paths)} paths; refusing to record a partial surface")
# The server stamps its own address into `servers`. Drop it so the recorded
# file does not change with the host it was recorded from.
doc.pop("servers", None)
with open(dest, "w", encoding="utf-8") as handle:
    json.dump(doc, handle, indent=1, sort_keys=True)
    handle.write("\n")
schemas = len(doc.get("components", {}).get("schemas", {}))
print(f"record-openapi: {len(paths)} paths, {operations} operations, {schemas} schemas")
PY
say "wrote ${out}"
