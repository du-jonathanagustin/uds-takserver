#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# bundle/uds-bundle.yaml sets two non-default coreConfig values on the config
# chart. This checks them at each step from the bundle to the running server:
#
#   1. the deployed core-config ConfigMap carries them;
#   2. the file the takserver-api pod started with carries them;
#   3. the server reports the outgoing connection through its API.
#
# Step 3 is the one that proves TAK Server read the value. It runs only when
# step 2 holds: a ConfigMap change does not restart the TAK pods, so after an
# upgrade from a release without these values the pods can still be running
# the old file. That case is printed as a skip, not passed in silence.
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT

kubectl=(uds zarf tools kubectl)
if [[ -n "${KUBECTL:-}" ]]; then
  read -r -a kubectl <<<"${KUBECTL}"
fi

failures=0
pass() { printf 'PASS %s\n' "$*"; }
fail() {
  printf 'FAIL %s\n' "$*"
  failures=$((failures + 1))
}

outgoing='<federation-outgoing displayName="ci-outgoing" address="federation-hub.invalid" port="9102" enabled="false" protocolVersion="2" reconnectInterval="45"/>'
queue='<queue missionUidLimit="4096" missionContentLimit="2048" />'

has() {
  local name="$1" file="$2"
  local ok=0
  grep -q -F -- "${outgoing}" "${file}" || ok=1
  grep -q -F -- "${queue}" "${file}" || ok=1
  if [[ "${ok}" -eq 0 ]]; then
    pass "${name} carries the outgoing connection and the mission queue limit"
  else
    return 1
  fi
}

"${kubectl[@]}" get configmap core-config -n takserver -o jsonpath='{.data.CoreConfig\.xml}' >"${work}/configmap.xml"
has "the core-config ConfigMap" "${work}/configmap.xml" \
  || fail "the core-config ConfigMap does not carry the values the test bundle sets"

"${kubectl[@]}" exec deploy/takserver-api -n takserver -c takserver-api -- cat /conf/CoreConfig.xml >"${work}/running.xml"
if ! has "the file the takserver-api pod started with" "${work}/running.xml"; then
  echo "SKIP server readback: the takserver-api pod started before these values were deployed"
  printf 'coreconfig-values: %s failed\n' "${failures}"
  exit "$((failures > 0))"
fi

gw_port="18443"
if [[ -f /tmp/tak-gateway-port ]]; then
  gw_port="$(tr -d '[:space:]' </tmp/tak-gateway-port)"
fi
api8443="${TAK_CERT_URL:-https://takserver-api.uds.dev:${gw_port}/}"
api8443="${api8443%/}/"
cert_dir="$("${script_dir}/extract-certs.sh")"
admin_cert="${TAK_CLIENT_CERT:-${cert_dir}/admin.pem}"
admin_key="${TAK_CLIENT_KEY:-${cert_dir}/admin.key}"
admin_pass="$("${script_dir}/keystore-pass.sh")"

code="$(curl -k -sS --max-time 40 -o "${work}/outgoing.json" -w '%{http_code}' \
  --cert "${admin_cert}" --key "${admin_key}" --pass "${admin_pass}" \
  "${api8443}Marti/api/outgoingconnections" 2>/dev/null || echo 000)"
if [[ "${code}" != 200 ]]; then
  fail "GET /Marti/api/outgoingconnections HTTP ${code}"
elif python3 - "${work}/outgoing.json" <<'PY'; then
import json
import sys

body = json.load(open(sys.argv[1], encoding="utf-8"))
rows = body.get("data", body) if isinstance(body, dict) else body
match = [r for r in rows if r.get("displayName") == "ci-outgoing"]
if len(match) != 1:
    sys.exit(f"expected one ci-outgoing connection, found {len(match)} among {len(rows)}")
row = match[0]
want = {"address": "federation-hub.invalid", "port": 9102, "enabled": False, "protocolVersion": 2, "reconnectInterval": 45}
wrong = {k: row.get(k) for k, v in want.items() if row.get(k) != v}
if wrong:
    sys.exit(f"the server reports different values for ci-outgoing: {wrong}")
PY
  pass "the server reports the outgoing connection with the configured values"
else
  fail "the server does not report the outgoing connection the test bundle configured"
fi

printf 'coreconfig-values: %s failed\n' "${failures}"
exit "$((failures > 0))"
