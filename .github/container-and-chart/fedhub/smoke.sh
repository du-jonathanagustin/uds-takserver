#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Start the Federation Hub image with a throwaway certificate authority and
# check what the image itself is responsible for: it runs unprivileged, the
# four processes start, the admin API answers the authorized certificate and
# refuses a client with none, the license files are present, and the container
# stops when one of the processes dies.
#
# Usage: smoke.sh <image>
set -euo pipefail

image="${1:?usage: smoke.sh <image>}"
name="fedhub-smoke-$$"
work="$(mktemp -d)"
password=atakatak # the password in the image's default configuration

cleanup() {
  docker rm -f "${name}" >/dev/null 2>&1 || true
  rm -rf "${work}"
}
trap cleanup EXIT

fail() {
  echo "FAIL $*" >&2
  docker logs "${name}" 2>&1 | tail -40 >&2 || true
  exit 1
}
pass() { echo "PASS $*"; }

for tool in docker openssl keytool curl; do
  command -v "${tool}" >/dev/null || { echo "smoke: ${tool} is required" >&2; exit 2; }
done

# A CA, a server certificate for localhost, and an admin client certificate.
cd "${work}"
mkdir files
openssl req -x509 -newkey rsa:3072 -sha256 -nodes -keyout ca.key -out ca.pem -days 2 \
  -subj "/CN=fedhub smoke CA" 2>/dev/null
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
chmod -R a+rX files

docker run -d --name "${name}" --memory 4g -p 127.0.0.1::9100 \
  -e FEDHUB_ADMIN_CERT=/opt/tak/federation-hub/certs/files/admin.pem \
  -v "${work}/files:/opt/tak/federation-hub/certs/files:ro" "${image}" >/dev/null
port="$(docker port "${name}" 9100/tcp | head -n 1 | sed 's/.*://')"
api="https://localhost:${port}/api"
admin=(--cacert ca.pem --cert admin.pem --key admin.key)

[[ "$(docker exec "${name}" id -u)" == 1000 ]] || fail "the container does not run as uid 1000"
pass "runs as uid 1000"

for file in LICENSE.md LICENSE.txt THIRDPARTY.md INTENT.md; do
  docker exec "${name}" test -s "/licenses/takserver/${file}" || fail "/licenses/takserver/${file} is missing"
done
docker exec "${name}" test -s /licenses/NOTICE.md || fail "/licenses/NOTICE.md is missing"
# The generated list has one table row per bundled library, and every library
# in the archives has to be on it.
listed="$(docker exec "${name}" grep -c '^| `' /licenses/takserver/third-party/THIRD-PARTY.md || true)"
[[ "${listed}" -ge 200 ]] || fail "the third-party list names ${listed} libraries; the archives bundle a few hundred"
docker exec "${name}" test -d /licenses/takserver/third-party/files || fail "the libraries' own license files are missing"
pass "license and notice files are present, with ${listed} third-party libraries listed"

status=000
for _ in $(seq 1 60); do
  status="$(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' --max-time 5 "${admin[@]}" "${api}/isAdmin" || true)"
  [[ "${status}" == 200 ]] && break
  [[ "$(docker inspect -f '{{.State.Running}}' "${name}")" == true ]] || fail "the container exited during startup"
  sleep 5
done
[[ "${status}" == 200 ]] || fail "the admin API did not answer the authorized certificate (last status ${status})"
pass "the admin API answers the authorized certificate, verified against the CA"

jvms="$(docker exec "${name}" bash -c 'for p in /proc/[0-9]*; do tr "\0" " " <"$p/cmdline" 2>/dev/null; echo; done' | grep -c '^java ' || true)"
[[ "${jvms}" == 4 ]] || fail "expected 4 java processes, found ${jvms}"
pass "policy, broker, UI and plugin manager are running"

# Same CA and host name, no client certificate: the refusal must come from the
# server asking for one, not from a verification error on this side.
if curl -s --noproxy '*' -o /dev/null --max-time 10 --cacert ca.pem "${api}/isAdmin" 2>"${work}/anon.err" -S; then
  fail "the admin API answered a client with no certificate"
fi
grep -q -i -E 'certificate required|handshake failure|bad certificate' "${work}/anon.err" \
  || fail "unexpected error without a client certificate: $(cat "${work}/anon.err")"
pass "the admin API refuses a client with no certificate"

pids="$(docker exec "${name}" bash -c 'for p in /proc/[0-9]*; do if tr "\0" " " <"$p/cmdline" 2>/dev/null | grep -q "federation-hub-broker.jar"; then basename "$p"; fi; done; true')"
broker="${pids%%$'\n'*}"
[[ -n "${broker}" ]] || fail "could not find the broker process"
docker exec "${name}" bash -c "kill -KILL ${broker}"
for _ in $(seq 1 30); do
  [[ "$(docker inspect -f '{{.State.Running}}' "${name}")" == false ]] && break
  sleep 1
done
[[ "$(docker inspect -f '{{.State.Running}}' "${name}")" == false ]] || fail "the container kept running after the broker was killed"
pass "the container stops when the broker dies"
