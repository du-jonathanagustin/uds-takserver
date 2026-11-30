#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Install the Federation Hub chart once per ci/*-values.yaml, on a cluster
# without UDS Core, and check that the running hub is the one those values
# describe:
#
#   1. the release becomes Ready;
#   2. `helm test` passes (listeners open or closed as configured, and each
#      refuses a client with no certificate);
#   3. the hub's own /api/getBrokerConfig, read with the admin certificate and
#      verified against the hub CA, reports each value under `expect:`;
#   4. each java process has the configured maximum heap.
#
# Usage: matrix.sh <image-repository> <image-tag> [values-file...]
# Needs helm, kubectl, openssl, keytool, curl and python3, and KUBECONFIG
# pointing at a disposable cluster that already has the image.
set -euo pipefail

repository="${1:?usage: matrix.sh <image-repository> <image-tag> [values-file...]}"
tag="${2:?usage: matrix.sh <image-repository> <image-tag> [values-file...]}"
shift 2
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
chart="$(dirname "${here}")"
if (($# == 0)); then
  set -- "${here}"/*-values.yaml
fi

work="$(mktemp -d)"
forward=""
namespace=""
# Called by the EXIT trap.
# shellcheck disable=SC2329
cleanup() {
  [[ -n "${forward}" ]] && kill "${forward}" 2>/dev/null || true
  [[ -n "${namespace}" ]] && kubectl delete namespace "${namespace}" --wait=false >/dev/null 2>&1 || true
  rm -rf "${work}"
}
trap cleanup EXIT

password=matrix-keystore-pass
( # A throwaway CA, a server certificate, and an admin client certificate.
  cd "${work}"
  mkdir files
  openssl req -x509 -newkey rsa:3072 -sha256 -nodes -keyout ca.key -out ca.pem -days 2 \
    -subj "/CN=fedhub matrix CA" 2>/dev/null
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

failures=0
for values in "$@"; do
  name="$(basename "${values}" -values.yaml)"
  namespace="fedhub-matrix-${name}"
  echo "=== ${name}"
  fail() {
    echo "FAIL ${name}: $*"
    failures=$((failures + 1))
  }

  kubectl create namespace "${namespace}" >/dev/null
  kubectl -n "${namespace}" create secret generic federation-hub-certs --from-file="${work}/files" >/dev/null
  kubectl -n "${namespace}" create secret generic federation-hub-keystore --from-literal="password=${password}" >/dev/null

  if ! helm install fedhub "${chart}" -n "${namespace}" -f "${values}" \
    --set "image.repository=${repository}" --set "image.tag=${tag}" --set image.pullPolicy=IfNotPresent \
    --set udsPackage.enabled=false --wait --timeout 6m >"${work}/install.log" 2>&1; then
    fail "the release did not become Ready"
    tail -5 "${work}/install.log"
    kubectl -n "${namespace}" get pods
    kubectl -n "${namespace}" logs deploy/federation-hub --all-containers --tail=30 || true
  else
    echo "PASS ${name}: release is Ready"

    if helm test fedhub -n "${namespace}" --logs --timeout 3m >"${work}/test.log" 2>&1; then
      grep -E '^(PASS|FAIL) ' "${work}/test.log" | sed "s/^/  helm test: /"
      echo "PASS ${name}: helm test"
    else
      grep -E '^(PASS|FAIL) ' "${work}/test.log" | sed "s/^/  helm test: /" || tail -20 "${work}/test.log"
      fail "helm test"
    fi

    kubectl -n "${namespace}" port-forward svc/federation-hub 19100:9100 >/dev/null 2>&1 &
    forward=$!
    broker=""
    for _ in $(seq 1 30); do
      broker="$(curl -s --noproxy '*' --max-time 5 --cacert "${work}/ca.pem" --cert "${work}/admin.pem" \
        --key "${work}/admin.key" https://localhost:19100/api/getBrokerConfig || true)"
      [[ "${broker}" == \{* ]] && break
      sleep 2
    done
    kill "${forward}" 2>/dev/null || true
    forward=""
    # Expand the process path inside the container.
    # shellcheck disable=SC2016
    heaps="$(kubectl -n "${namespace}" exec deploy/federation-hub -c federation-hub -- bash -c \
      'for p in /proc/[0-9]*; do tr "\0" " " <"$p/cmdline" 2>/dev/null; echo; done' | grep '^java ' || true)"

    if ! BROKER="${broker}" HEAPS="${heaps}" python3 - "${values}" <<'PY'; then
import json
import os
import re
import sys

import yaml

expect = (yaml.safe_load(open(sys.argv[1], encoding="utf-8")) or {}).get("expect", {})
try:
    broker = json.loads(os.environ["BROKER"])
except ValueError:
    sys.exit("  the admin API did not return the broker config: " + os.environ["BROKER"][:200])
bad = 0
heaps = expect.pop("heap", {})
for key, want in expect.items():
    got = broker.get(key)
    ok = got == want
    bad += not ok
    print(f"  {'PASS' if ok else 'FAIL'} broker reports {key} = {got!r}" + ("" if ok else f", expected {want!r}"))
jars = {"policy": "federation-hub-policy.jar", "broker": "federation-hub-broker.jar",
        "ui": "federation-hub-ui.war", "pluginManager": "federation-hub-plugin-manager.jar"}
for name, want in heaps.items():
    line = next((l for l in os.environ["HEAPS"].splitlines() if jars[name] in l), "")
    got = re.search(r"-Xmx(\d+)m", line)
    ok = bool(got) and int(got.group(1)) == want
    bad += not ok
    print(f"  {'PASS' if ok else 'FAIL'} {name} runs with -Xmx{got.group(1) if got else '?'}m" + ("" if ok else f", expected {want}"))
sys.exit(bad > 0)
PY
      fail "the running hub does not match the values"
    else
      echo "PASS ${name}: the running hub matches the values"
    fi
  fi

  helm uninstall fedhub -n "${namespace}" >/dev/null 2>&1 || true
  kubectl delete namespace "${namespace}" --wait=true --timeout=120s >/dev/null 2>&1 || true
  namespace=""
done

echo "matrix: ${failures} failed"
exit "$((failures > 0))"
