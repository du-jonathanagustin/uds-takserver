#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Runs the relay and the viewer against a deployed TAK Server.
#
# Two TakClients are created. One is the relay's identity. The other sends
# three objects through the gateway the way a field device would. A headless
# browser with an emulated headset then loads the viewer from the relay,
# enters VR, and must find those three objects on the table.
#
# Needs: kubectl pointed at the cluster, node, pnpm install done in vr/.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
vr="$(dirname "${here}")"
run="$(mktemp -d)"
stream_host="${TAK_STREAM_HOST:-takserver-stream.uds.dev}"
marker="vr-table-$$"
pids=()

cleanup() {
  for pid in "${pids[@]}"; do kill "${pid}" 2>/dev/null || true; done
  kubectl delete takclient -n takclients vr-table vr-sender --ignore-not-found --wait=false >/dev/null 2>&1 || true
  rm -rf "${run}"
}
trap cleanup EXIT

echo "== two TakClients"
for name in vr-table vr-sender; do
  kubectl apply -f - <<EOF
apiVersion: tak.uds.dev/v1alpha1
kind: TakClient
metadata:
  name: ${name}
  namespace: takclients
spec:
  callsign: ${name}
  groups:
    - Operators
EOF
done
kubectl wait takclient -n takclients vr-table vr-sender --for=condition=Ready --timeout=180s

for name in vr-table vr-sender; do
  mkdir -p "${run}/${name}"
  for file in client.pem client.key ca.pem; do
    kubectl get secret -n takclients "${name}" -o "jsonpath={.data.${file//./\\.}}" | base64 -d >"${run}/${name}/${file}"
    test -s "${run}/${name}/${file}"
  done
done

echo "== the gateway's 8089"
if ! getent hosts "${stream_host}" | grep -q '^127\.0\.0\.1'; then
  echo "127.0.0.1 ${stream_host}" | sudo tee -a /etc/hosts >/dev/null
fi
port="${TAK_STREAM_PORT:-18089}"
kubectl -n istio-passthrough-gateway port-forward svc/passthrough-ingressgateway "${port}:8089" >"${run}/forward.log" 2>&1 &
pids+=($!)
for _ in $(seq 1 30); do
  (exec 3<>"/dev/tcp/127.0.0.1/${port}") 2>/dev/null && break
  sleep 1
done

echo "== relay"
(cd "${vr}" && node build.mjs)
TAK_HOST="${stream_host}" TAK_PORT="${port}" LISTEN_HOST=127.0.0.1 LISTEN_PORT=18080 \
  TAK_CLIENT_CERT="${run}/vr-table/client.pem" TAK_CLIENT_KEY="${run}/vr-table/client.key" TAK_CA="${run}/vr-table/ca.pem" \
  node "${vr}/relay/server.mjs" >"${run}/relay.log" 2>&1 &
pids+=($!)
for _ in $(seq 1 30); do
  [[ "$(curl -s -o /dev/null -w '%{http_code}' --noproxy '*' http://127.0.0.1:18080/readyz)" == 200 ]] && break
  sleep 1
done
if [[ "$(curl -s -o /dev/null -w '%{http_code}' --noproxy '*' http://127.0.0.1:18080/readyz)" != 200 ]]; then
  cat "${run}/relay.log"
  echo "FAIL: the relay did not connect to ${stream_host}:${port} with its issued certificate" >&2
  exit 1
fi
echo "ok: the relay holds a connection to ${stream_host} with the vr-table certificate"

echo "== three objects from the second client"
node "${here}/send-cot.mjs" "${stream_host}" "${port}" \
  "${run}/vr-sender/client.pem" "${run}/vr-sender/client.key" "${run}/vr-sender/ca.pem" 40 \
  "${marker}-a,a-f-G-U-C,38.8895,-77.0353,ALPHA" \
  "${marker}-b,a-h-G,38.8995,-77.0253,BRAVO" \
  "${marker}-c,a-n-G,38.8835,-77.0453,CHARLIE" >"${run}/sender.log" 2>&1 &
pids+=($!)

echo "== the viewer in an emulated headset"
node "${here}/cluster-view.mjs" http://127.0.0.1:18080 "${marker}" "${VR_SCREENSHOT:-}"
echo "vr: all cluster checks passed"
