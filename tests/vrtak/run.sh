#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Checks that VR-TAK can use what the TakClient operator issues, against the
# standalone TAK Server (tests/crud/standalone/server.sh up).
#
# VR-TAK is a Windows Unreal Engine program and is not run here. Its network
# side is commoncommo, which is: vrtak-probe drives that library with the
# calls VR-TAK makes, and vrtak-import.py repeats VR-TAK's data package import
# from its source. See docs/how-to/connect-vr-tak.md for what this does and
# does not show.
#
# 1. The operator's exporter writes a data package for a new identity.
# 2. The import yields the connection and the three PEM files VR-TAK makes.
# 3. The probe connects on 8089 with that material.
# 4. A marker a second client sends reaches the VR-TAK identity.
# 5. Controls: a wrong password, a truststore without the server's CA, and a
#    client certificate from another CA must each fail.
# 6. The PEM files authenticate an HTTPS call on 8443, as VR-TAK's file
#    transfers do.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "${here}/../.." && pwd)"
state="${STANDALONE_DIR:-${root}/tests/.playwright/standalone}"
work="${VRTAK_BUILD_DIR:-${root}/tests/.playwright/vrtak}"
probe="${work}/vrtak-probe"
run="${work}/run"
name=tak-standalone # a name in the standalone server's certificate

[[ -x "${probe}" ]] || { echo "vrtak: run tests/vrtak/build.sh first" >&2; exit 1; }
[[ -f "${state}/env.sh" ]] || { echo "vrtak: run tests/crud/standalone/server.sh up first" >&2; exit 1; }
# shellcheck disable=SC1091 # written by server.sh up
. "${state}/env.sh"
address="${TAK_STANDALONE_ADDRESS:?standalone fixture did not set the server address}"
pki="${state}/run/pki"

# VR-TAK connects to the name in the data package, so the name has to resolve.
if ! getent hosts "${name}" | grep -q "^${address} "; then
  echo "${address} ${name}" | sudo tee -a /etc/hosts >/dev/null
fi

rm -rf "${run}"
mkdir -p "${run}"
package() { # callsign password ca.pem ca.key
  (cd "${root}/pepr" && npx tsx "${here}/make-package.ts" "$3" "$4" "$1" "${name}" "$2" "${run}/$1.zip")
}
# Prints the probe's markers on one line. The probe's exit status is the result.
probe() {
  local status=0
  NO_PROXY='*' no_proxy='*' timeout 90 "${probe}" "$@" >"${run}/probe.out" 2>"${run}/probe.err" || status=$?
  tr '\n' ' ' <"${run}/probe.out"
  echo
  return "${status}"
}
expect_failure() { # label marker probe-arguments...
  local label="$1" marker="$2"
  shift 2
  if probe "$@" --seconds 15 >"${run}/control.out"; then
    echo "vrtak: ${label} connected, and must not" >&2
    exit 1
  fi
  grep -q "${marker}" "${run}/control.out" || {
    echo "vrtak: ${label} failed, but not with ${marker}: $(cat "${run}/control.out")" >&2
    exit 1
  }
  echo "ok: ${label} is refused (${marker})"
}

echo "== data package from the TakClient exporter"
vr_pass='Vr-Tak-Pass-1'
package vrtak-test "${vr_pass}" "${pki}/ca.pem" "${pki}/ca.key"
python3 "${here}/vrtak-import.py" "${run}/vrtak-test.zip" "${run}/vrtak" >"${run}/connection.json"
connection="${run}/vrtak/Connections/TAK Server"
python3 - "${run}/connection.json" "${name}" <<'PY'
import json, sys
c = json.loads(open(sys.argv[1]).readline())
assert (c["host"], c["port"], c["protocol"]) == (sys.argv[2], 8089, "ssl"), c
assert c["connectAtStart"] is True and c["clientCertificate"] == "vrtak-test.p12" and c["certificateAuthority"] == "truststore.p12", c
print("ok: VR-TAK's import yields one connection:", c["host"], c["port"], c["protocol"])
PY
for pem in key.pem cert.pem caCert.pem; do
  grep -q "BEGIN" "${connection}/${pem}" || { echo "vrtak: ${pem} is empty" >&2; exit 1; }
done
echo "ok: openssl wrote key.pem, cert.pem and caCert.pem"

vr=(8089 ssl "${connection}/vrtak-test.p12" "${connection}/truststore.p12" "${vr_pass}" "${vr_pass}" VRTAK-interop vrtak-test)

echo "== connect"
probe "${name}" "${vr[@]}" --seconds 30 | grep -q "INTERFACE_UP .*PROBE_OK" || {
  echo "vrtak: no connection: $(cat "${run}/probe.out" "${run}/probe.err" | tail -5)" >&2
  exit 1
}
echo "ok: connected on 8089 with the package's certificate and truststore"

echo "== a marker from a second client"
second_pass='Second-Pass-1'
package second-client "${second_pass}" "${pki}/ca.pem" "${pki}/ca.key"
mkdir -p "${run}/second" && (cd "${run}/second" && unzip -qo ../second-client.zip)
marker="synthetic-marker-$$"
probe "${name}" "${vr[@]}" --expect "${marker}" --seconds 60 >"${run}/receiver.out" &
receiver=$!
sleep 5
probe "${name}" 8089 ssl "${run}/second/certs/second-client.p12" "${run}/second/certs/truststore.p12" \
  "${second_pass}" "${second_pass}" SECOND-interop second-client --send "${marker}" --seconds 20 >"${run}/sender.out" \
  || { echo "vrtak: the second client could not send: $(cat "${run}/sender.out")" >&2; exit 1; }
wait "${receiver}" || { echo "vrtak: the marker did not arrive: $(cat "${run}/receiver.out")" >&2; exit 1; }
grep -q "RECEIVED ${marker}" "${run}/receiver.out"
echo "ok: the VR-TAK identity received ${marker}"

echo "== controls"
expect_failure "a wrong certificate password" ADD_INTERFACE_FAILED \
  "${name}" 8089 ssl "${connection}/vrtak-test.p12" "${connection}/truststore.p12" wrong "${vr_pass}" U1 c1
mkdir -p "${run}/other"
openssl req -x509 -newkey rsa:2048 -nodes -keyout "${run}/other/ca.key" -out "${run}/other/ca.pem" -days 1 \
  -subj "/O=Other/CN=other CA" 2>/dev/null
other_pass='Other-Pass-1'
package stranger "${other_pass}" "${run}/other/ca.pem" "${run}/other/ca.key"
(cd "${run}/other" && unzip -qo ../stranger.zip)
expect_failure "a truststore without the server's CA" INTERFACE_ERROR \
  "${name}" 8089 ssl "${connection}/vrtak-test.p12" "${run}/other/certs/truststore.p12" "${vr_pass}" "${other_pass}" U2 c2
expect_failure "a client certificate from another CA" INTERFACE_ERROR \
  "${name}" 8089 ssl "${run}/other/certs/stranger.p12" "${connection}/truststore.p12" "${other_pass}" "${vr_pass}" U3 c3

echo "== HTTPS with the PEM files"
code="$(curl -s --noproxy '*' --max-time 20 -o /dev/null -w '%{http_code}' --resolve "${name}:8443:${address}" \
  --cacert "${connection}/caCert.pem" --cert "${connection}/cert.pem" --key "${connection}/key.pem" \
  "https://${name}:8443/Marti/api/version")"
[[ "${code}" == 200 ]] || { echo "vrtak: 8443 answered ${code} to the PEM files" >&2; exit 1; }
echo "ok: 8443 accepts cert.pem and key.pem, verified with caCert.pem"

echo "vrtak: all checks passed"
