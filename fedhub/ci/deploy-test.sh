#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Deploys the Federation Hub Zarf package with throwaway certificates and
# checks the hub it started:
#
#   1. the package deploys, and once the two Secrets exist the Deployment
#      becomes Ready;
#   2. the hub's admin API, read with the admin certificate and verified
#      against the hub CA, returns its broker configuration;
#   3. the same call with no certificate is refused;
#   4. on a cluster with UDS Core, the UDS Package is Ready.
#
# On a cluster without UDS Core the chart's Package resource is turned off,
# so this also runs on a plain cluster that has had `zarf init`.
#
# Usage: deploy-test.sh <zarf-package-federation-hub-*.tar.zst>
# Needs uds, openssl, keytool and curl, and a disposable cluster.
set -euo pipefail

package="${1:?usage: deploy-test.sh <package.tar.zst>}"
namespace=federation-hub
k() { uds zarf tools kubectl "$@"; }
work="$(mktemp -d)"
forward=""
cleanup() {
  [[ -n "${forward}" ]] && kill "${forward}" 2>/dev/null || true
  rm -rf "${work}"
}
trap cleanup EXIT

password="deploy-test-$(openssl rand -hex 8)"
( # A throwaway CA, a server certificate, and an admin client certificate.
  cd "${work}"
  mkdir files
  openssl req -x509 -newkey rsa:3072 -sha256 -nodes -keyout ca.key -out ca.pem -days 2 \
    -subj "/CN=fedhub deploy test CA" 2>/dev/null
  leaf() {
    openssl req -newkey rsa:3072 -sha256 -nodes -keyout "$1.key" -out "$1.csr" -subj "/CN=$1" 2>/dev/null
    openssl x509 -req -sha256 -in "$1.csr" -CA ca.pem -CAkey ca.key -CAcreateserial -out "$1.pem" -days 2 \
      -extfile <(printf '%s\n' 'basicConstraints=critical,CA:FALSE' \
        'keyUsage=critical,digitalSignature,keyEncipherment' "extendedKeyUsage=$2" ${3:+"subjectAltName=$3"}) 2>/dev/null
  }
  leaf takserver serverAuth,clientAuth DNS:localhost,IP:127.0.0.1
  leaf admin clientAuth
  openssl pkcs12 -export -name takserver -inkey takserver.key -in takserver.pem -certfile ca.pem \
    -out takserver.p12 -passout "pass:${password}"
  keytool -importkeystore -noprompt -srckeystore takserver.p12 -srcstoretype PKCS12 -srcstorepass "${password}" \
    -destkeystore files/takserver.jks -deststoretype JKS -deststorepass "${password}" -destkeypass "${password}" >/dev/null 2>&1
  for store in fed-truststore truststore-root; do
    keytool -importcert -noprompt -alias ca -file ca.pem -keystore "files/${store}.jks" -storetype JKS \
      -storepass "${password}" >/dev/null 2>&1
  done
  cp ca.pem admin.pem files/
)

core=true
k get crd packages.uds.dev >/dev/null 2>&1 || core=false
extra=()
if [[ "${core}" == false ]]; then
  echo "no UDS Core on this cluster: deploying without the UDS Package resource"
  extra+=(--set-values chartOverrides.federation-hub.udsPackage.enabled=false)
fi

# The order an operator follows: the package first, so Zarf creates the
# namespace with its image pull secret, then the two Secrets.
echo "== deploy"
uds zarf package deploy "${package}" --confirm "${extra[@]}"
k -n "${namespace}" get secret private-registry -o name

echo "== the two Secrets the chart reads"
k -n "${namespace}" create secret generic federation-hub-certs --from-file="${work}/files"
k -n "${namespace}" create secret generic federation-hub-keystore --from-literal="password=${password}"
k -n "${namespace}" rollout status deploy/federation-hub --timeout=600s

echo "== the admin API"
k -n "${namespace}" port-forward svc/federation-hub 19100:9100 >/dev/null 2>&1 &
forward=$!
broker=""
for _ in $(seq 1 30); do
  broker="$(curl --fail -s --noproxy '*' --max-time 5 --cacert "${work}/ca.pem" --cert "${work}/admin.pem" \
    --key "${work}/admin.key" https://localhost:19100/api/getBrokerConfig || true)"
  [[ "${broker}" == \{* ]] && break
  sleep 2
done
[[ "${broker}" == \{* ]] || { echo "the admin API did not return the broker configuration: ${broker:0:200}" >&2; exit 1; }
python3 - "${broker}" <<'PY'
import json
import sys

config = json.loads(sys.argv[1])
assert config.get("v2Enabled") is True and config.get("v1Enabled") is False, config
print("PASS the hub reports v2 on and v1 off, the chart's defaults")
PY
if curl -sS --noproxy '*' --max-time 8 --cacert "${work}/ca.pem" -o /dev/null \
  https://localhost:19100/api/getBrokerConfig 2>"${work}/anon.err"; then
  echo "the admin API answered a client with no certificate" >&2
  exit 1
fi
if ! grep -qiE 'certificate required|handshake failure|bad certificate' "${work}/anon.err"; then
  echo "unexpected error without a client certificate: $(cat "${work}/anon.err")" >&2
  exit 1
fi
curl --fail -sS --noproxy '*' --max-time 5 --cacert "${work}/ca.pem" --cert "${work}/admin.pem" \
  --key "${work}/admin.key" -o /dev/null https://localhost:19100/api/getBrokerConfig
echo "PASS the admin API refuses a client with no certificate"

if [[ "${core}" == true ]]; then
  echo "== the UDS Package"
  k -n "${namespace}" wait package/federation-hub --for=jsonpath='{.status.phase}'=Ready --timeout=180s
  echo "PASS the UDS Package is Ready"
fi
echo "federation-hub package: all checks passed"
