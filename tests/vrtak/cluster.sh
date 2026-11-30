#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# VR-TAK against the deployed package, with what a device owner would get:
#
# 1. Two TakClient resources are applied and the operator issues each a
#    certificate and a data package.
# 2. VR-TAK's import (vrtak-import.py) is run on the first package, as issued.
# 3. vrtak-probe, which drives VR-TAK's network library, connects to the
#    streaming name and port written in that package, through the passthrough
#    gateway.
# 4. The second client sends a marker and the first must receive it.
# 5. Where the package publishes 8443 on the streaming host, the PEM files
#    VR-TAK derives authenticate an HTTPS call there, and a client with no
#    certificate is refused.
#
# VR-TAK itself is a Windows Unreal Engine program and is not run here. See
# docs/how-to/connect-vr-tak.md.
#
# The client library sends no server name, so the stream is reached on the
# gateway's own 8089, not on 443. This forwards the gateway Service's 8089 to
# the same local port, so the package's host and port are used as written.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "${here}/../.." && pwd)"
work="${VRTAK_BUILD_DIR:-${root}/tests/.playwright/vrtak}"
probe_bin="${work}/vrtak-probe"
domain="${DOMAIN:-uds.dev}"
stream_host="takserver-stream.${domain}"
first="vrtak-test"
second="vrtak-second"
run="$(mktemp -d)"
forward=""
k() { uds zarf tools kubectl "$@"; }

[[ -x "${probe_bin}" ]] || { echo "vrtak: run tests/vrtak/build.sh first" >&2; exit 1; }

cleanup() {
  [[ -n "${forward}" ]] && kill "${forward}" 2>/dev/null || true
  k delete takclient "${first}" "${second}" -n takclients --ignore-not-found --wait=false >/dev/null 2>&1 || true
  rm -rf "${run}"
}
trap cleanup EXIT

echo "== two TakClients"
for name in "${first}" "${second}"; do
  k apply -f - <<YAML
apiVersion: tak.uds.dev/v1alpha1
kind: TakClient
metadata:
  name: ${name}
  namespace: takclients
spec:
  callsign: ${name}
  groups:
    - Operators
YAML
done
for name in "${first}" "${second}"; do
  k wait takclient "${name}" -n takclients --for=condition=Ready --timeout=300s
  k get secret "${name}" -n takclients -o 'jsonpath={.data.package\.zip}' | base64 -d >"${run}/${name}.zip"
done

echo "== VR-TAK's import of the issued package"
python3 "${here}/vrtak-import.py" "${run}/${first}.zip" "${run}/vrtak" >"${run}/connection.json"
python3 "${here}/vrtak-import.py" "${run}/${second}.zip" "${run}/second" >"${run}/second.json"
read -r host port protocol client_p12 client_pass ca_p12 ca_pass directory < <(python3 - "${run}/connection.json" <<'PY'
import json, sys
c = json.loads(open(sys.argv[1]).readline())
print(c["host"], c["port"], c["protocol"], c["clientCertificate"], c["clientPassword"],
      c["certificateAuthority"], c["caPassword"], c["directory"].replace(" ", "\x1f"))
PY
)
directory="${directory//$'\x1f'/ }"
[[ "${host}" == "${stream_host}" && "${port}" == 8089 && "${protocol}" == ssl ]] \
  || { echo "vrtak: the package names ${host}:${port}:${protocol}, not ${stream_host}:8089:ssl" >&2; exit 1; }
echo "ok: the package gives VR-TAK ${host}:${port}:${protocol}"

echo "== the gateway's 8089"
if ! getent hosts "${stream_host}" | grep -q "^127\.0\.0\.1 "; then
  echo "127.0.0.1 ${stream_host}" | sudo tee -a /etc/hosts >/dev/null
fi
k -n istio-passthrough-gateway port-forward svc/passthrough-ingressgateway 8089:8089 >"${run}/forward.log" 2>&1 &
forward=$!
for _ in $(seq 1 20); do
  (exec 3<>"/dev/tcp/127.0.0.1/8089") 2>/dev/null && break
  sleep 1
done

probe() {
  local status=0
  NO_PROXY='*' no_proxy='*' timeout 120 "${probe_bin}" "$@" >"${run}/probe.out" 2>"${run}/probe.err" || status=$?
  tr '\n' ' ' <"${run}/probe.out"
  echo
  return "${status}"
}
vr=("${host}" "${port}" "${protocol}" "${directory}/${client_p12}" "${directory}/${ca_p12}" "${client_pass}" "${ca_pass}" VRTAK-cluster "${first}")
second_dir="${run}/second/Connections/TAK Server"
second_pass="$(python3 -c 'import json,sys; print(json.loads(open(sys.argv[1]).readline())["clientPassword"])' "${run}/second.json")"

echo "== connect"
# A first connection can create the user's groups, and TAK 5.7 then hides
# that subscription (see tests/api-smoke.sh). Connect each identity once first.
probe "${vr[@]}" --seconds 30 | grep -q "INTERFACE_UP .*PROBE_OK" || {
  echo "vrtak: no connection: $(tail -5 "${run}/probe.out" "${run}/probe.err")" >&2
  exit 1
}
probe "${host}" "${port}" "${protocol}" "${second_dir}/${second}.p12" "${second_dir}/truststore.p12" \
  "${second_pass}" "${second_pass}" SECOND-cluster "${second}" --seconds 30 >/dev/null \
  || { echo "vrtak: the second client could not connect: $(tail -5 "${run}/probe.err")" >&2; exit 1; }
echo "ok: both identities connect on ${host}:${port} with their issued packages"

echo "== a marker from the second client"
marker="synthetic-marker-$$"
probe "${vr[@]}" --expect "${marker}" --seconds 90 >"${run}/receiver.out" &
receiver=$!
sleep 8
NO_PROXY='*' no_proxy='*' timeout 60 "${probe_bin}" "${host}" "${port}" "${protocol}" \
  "${second_dir}/${second}.p12" "${second_dir}/truststore.p12" "${second_pass}" "${second_pass}" \
  SECOND-cluster "${second}" --send "${marker}" --seconds 20 >"${run}/sender.out" 2>"${run}/sender.err" \
  || { echo "vrtak: the second client could not send: $(cat "${run}/sender.out")" >&2; exit 1; }
wait "${receiver}" || { echo "vrtak: the marker did not arrive: $(cat "${run}/receiver.out")" >&2; exit 1; }
grep -q "RECEIVED ${marker}" "${run}/receiver.out"
echo "ok: ${first} received ${marker} through the deployed package"

# VR-TAK sends data packages, Data Sync and file transfers over HTTPS to 8443
# on the host it streams to, with the three PEM files its import made. It
# verifies the server certificate against caCert.pem and does not check the
# name (CURLOPT_SSL_VERIFYHOST is off in its engine patch). This is published
# only with standardPorts.desktopApiEnabled.
echo "== HTTPS on the streaming host's 8443"
if ! k -n istio-passthrough-gateway get svc passthrough-ingressgateway -o jsonpath='{.spec.ports[*].port}' | tr ' ' '\n' | grep -qx 8443 \
  || ! k -n takserver get gateway.networking.istio.io takserver-standard-ports -o jsonpath='{.spec.servers[*].port.number}' | tr ' ' '\n' | grep -qx 8443; then
  echo "skipped: 8443 is not published on the streaming host (standardPorts.desktopApiEnabled is off)"
  echo "vrtak: all cluster checks passed"
  exit 0
fi
k -n istio-passthrough-gateway port-forward svc/passthrough-ingressgateway 8443:8443 >"${run}/forward-api.log" 2>&1 &
api_forward=$!
trap 'kill "${api_forward}" 2>/dev/null || true; cleanup' EXIT
for _ in $(seq 1 20); do
  (exec 3<>"/dev/tcp/127.0.0.1/8443") 2>/dev/null && break
  sleep 1
done
python3 - "${stream_host}" "${directory}" <<'PY'
import http.client
import ssl
import sys

host, directory = sys.argv[1], sys.argv[2]


def context(with_certificate):
    # What VR-TAK's HTTP layer does: verify the chain against caCert.pem, do
    # not compare the name, and send the name as SNI.
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.load_verify_locations(directory + "/caCert.pem")
    ctx.check_hostname = False
    if with_certificate:
        ctx.load_cert_chain(directory + "/cert.pem", directory + "/key.pem")
    return ctx


def get(with_certificate):
    connection = http.client.HTTPSConnection(host, 8443, context=context(with_certificate), timeout=30)
    connection.request("GET", "/Marti/api/version")
    response = connection.getresponse()
    return response.status, response.read().decode(errors="replace")


status, body = get(True)
assert status == 200 and body.strip(), f"8443 answered {status} to the VR-TAK identity: {body[:200]}"
print(f"ok: {host}:8443 answers the VR-TAK identity, verified with caCert.pem (TAK Server {body.strip()[:40]})")
try:
    status, body = get(False)
except (ssl.SSLError, ConnectionError, http.client.RemoteDisconnected) as error:
    print(f"ok: {host}:8443 refuses a client with no certificate ({type(error).__name__})")
else:
    raise SystemExit(f"8443 answered {status} to a client with no certificate")
# The route must still be up after the refusal.
status, _ = get(True)
assert status == 200, f"8443 answered {status} after the refusal"
PY
echo "vrtak: all cluster checks passed"
