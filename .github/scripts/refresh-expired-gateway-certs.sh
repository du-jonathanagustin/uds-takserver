#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Replace the default gateway certificates of a restored UDS Core checkpoint
# when they have expired.
#
# UDS Core ships default *.uds.dev and *.admin.uds.dev gateway certificates.
# Those of Core 1.15.x and 1.16.0 expired on 2026-12-04. An upgrade baseline
# that is an old release (the PostgreSQL 15 upgrade starts from v0.6.0, on Core
# 1.15.2) restores such a checkpoint; Istio then refuses the expired
# certificate, nothing serves HTTPS, and the step that waits for
# https://sso.uds.dev times out. The released packages cannot change, so the
# test replaces the certificate.
#
# This writes one certificate for the three name patterns into both gateway
# secrets and, on a CI runner, trusts it so a verifying client works. It does
# nothing unless REFRESH_EXPIRED_GATEWAY_CERTS is exactly "true" and a gateway
# certificate is actually expired: a checkpoint with valid certificates is left
# alone, so the install and regular upgrade paths are unchanged. The key lives
# only in a temporary directory (mode 700) and in the cluster secrets. It is
# never printed, never passed on a command line and never written to the
# repository.
set -euo pipefail

if [[ "${REFRESH_EXPIRED_GATEWAY_CERTS:-false}" != "true" ]]; then
  echo "refresh-expired-gateway-certs: not requested; leaving the gateway certificates alone"
  exit 0
fi

if command -v kubectl >/dev/null 2>&1; then
  k() { kubectl "$@"; }
elif command -v uds >/dev/null 2>&1; then
  k() { uds zarf tools kubectl "$@"; }
else
  echo "refresh-expired-gateway-certs: kubectl is not available" >&2
  exit 1
fi

namespaces=(istio-tenant-gateway istio-admin-gateway)

# Succeeds when the gateway's certificate is present and has expired.
is_expired() {
  local pem
  pem="$(k -n "$1" get secret gateway-tls -o jsonpath='{.data.tls\.crt}' 2>/dev/null | base64 -d 2>/dev/null)" || return 1
  [[ -n "${pem}" ]] || return 1
  ! openssl x509 -checkend 0 -noout <<<"${pem}" >/dev/null 2>&1
}

expired=()
for namespace in "${namespaces[@]}"; do
  if is_expired "${namespace}"; then
    expired+=("${namespace}")
  fi
done
if [[ "${#expired[@]}" -eq 0 ]]; then
  echo "refresh-expired-gateway-certs: no expired gateway certificate; nothing to replace"
  exit 0
fi
echo "refresh-expired-gateway-certs: expired certificate in: ${expired[*]}"

work="$(mktemp -d)"
chmod 700 "${work}"
trap 'rm -rf "${work}"' EXIT

openssl req -x509 -newkey rsa:2048 -nodes -days 3 \
  -keyout "${work}/tls.key" -out "${work}/tls.crt" \
  -subj "/CN=*.uds.dev" \
  -addext "subjectAltName=DNS:*.uds.dev,DNS:uds.dev,DNS:*.admin.uds.dev" \
  -addext "keyUsage=critical,digitalSignature,keyEncipherment" \
  -addext "extendedKeyUsage=serverAuth" >/dev/null 2>&1
chmod 600 "${work}/tls.key"

crt="$(base64 -w0 <"${work}/tls.crt")"
key="$(base64 -w0 <"${work}/tls.key")"
printf '{"data":{"tls.crt":"%s","tls.key":"%s"}}' "${crt}" "${key}" >"${work}/patch.json"
chmod 600 "${work}/patch.json"

# Both gateways get the same certificate, expired or not, so a client sees one.
for namespace in "${namespaces[@]}"; do
  k -n "${namespace}" patch secret gateway-tls --type=merge --patch-file "${work}/patch.json" >/dev/null
  echo "refresh-expired-gateway-certs: replaced gateway-tls in ${namespace}"
done

# A pod that imported the certificate the gateway presented (TAK's trust import
# at pod start) keeps the old one. A caller that must restart such pods names a
# file here; it exists only when this run replaced the certificates.
if [[ -n "${REFRESH_EXPIRED_GATEWAY_CERTS_MARKER:-}" ]]; then
  : >"${REFRESH_EXPIRED_GATEWAY_CERTS_MARKER}"
fi

# A verifying client (the Zarf wait, curl) reads the runner's trust store.
if [[ "${GITHUB_ACTIONS:-}" == "true" ]] && sudo -n true 2>/dev/null; then
  sudo install -m 0644 "${work}/tls.crt" /usr/local/share/ca-certificates/uds-test-gateway.crt
  sudo update-ca-certificates >/dev/null
  echo "refresh-expired-gateway-certs: trusted the replacement certificate on this runner"
else
  echo "refresh-expired-gateway-certs: not trusted here; a verifying client will still reject it" >&2
fi
