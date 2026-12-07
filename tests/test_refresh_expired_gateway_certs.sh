#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
#
# .github/scripts/refresh-expired-gateway-certs.sh replaces an expired gateway
# certificate and nothing else. A stub kubectl serves the two gateway secrets
# and records every patch; real OpenSSL makes the certificates, one of them
# genuinely expired (2020). Nothing here needs a cluster or the network.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
script="${root}/.github/scripts/refresh-expired-gateway-certs.sh"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT

mkdir -p "${work}/bin" "${work}/ca/newcerts"
: >"${work}/ca/index.txt"
echo 01 >"${work}/ca/serial"
cat >"${work}/ca/ca.cnf" <<'CNF'
[ca]
default_ca = test
[test]
dir = .
database = $dir/index.txt
new_certs_dir = $dir/newcerts
serial = $dir/serial
default_md = sha256
policy = any
unique_subject = no
[any]
commonName = supplied
CNF

make_certificate() { # NAME expired|valid
  local name="$1" kind="$2" start end
  openssl req -newkey rsa:2048 -nodes -keyout "${work}/${name}.key" -out "${work}/${name}.csr" -subj "/CN=${name}" >/dev/null 2>&1
  if [[ "${kind}" == expired ]]; then
    start=20200101000000Z
    end=20200102000000Z
  else
    start=20250101000000Z
    end=20990101000000Z
  fi
  (cd "${work}/ca" && openssl ca -batch -selfsign -config ca.cnf -in "${work}/${name}.csr" \
    -keyfile "${work}/${name}.key" -startdate "${start}" -enddate "${end}" -notext \
    -out "${work}/${name}.crt" >/dev/null 2>&1)
}
make_certificate expired expired
make_certificate valid valid

cat >"${work}/bin/kubectl" <<'STUB'
#!/usr/bin/env bash
# get secret: print the base64 certificate configured for the namespace, or fail.
# patch secret: keep the patch file the script passed.
echo "kubectl $*" >>"${STUB_DIR}/calls"
namespace=""
args=("$@")
for ((i = 0; i < ${#args[@]}; i++)); do
  [[ "${args[i]}" == -n ]] && namespace="${args[i + 1]}"
done
case " $* " in
  *" get secret gateway-tls "*)
    file="${STUB_DIR}/secret-${namespace}"
    [[ -f "${file}" ]] || exit 1
    cat "${file}"
    ;;
  *" patch secret gateway-tls "*)
    for ((i = 0; i < ${#args[@]}; i++)); do
      if [[ "${args[i]}" == --patch-file ]]; then
        cp "${args[i + 1]}" "${STUB_DIR}/patch-${namespace}"
      fi
    done
    exit 0
    ;;
  *) exit 2 ;;
esac
STUB
chmod +x "${work}/bin/kubectl"

failures=0
check() { # DESCRIPTION CONDITION-RESULT
  if [[ "$2" == yes ]]; then
    echo "PASS: $1"
  else
    echo "FAIL: $1" >&2
    failures=$((failures + 1))
  fi
}
yesno() { if "$@" >/dev/null 2>&1; then echo yes; else echo no; fi; }

# write_secret KIND FILE: "none" is no secret at all, "empty" a secret whose certificate data is empty.
write_secret() {
  case "$1" in
    none) ;;
    empty) : >"$2" ;;
    *) base64 -w0 <"${work}/$1.crt" >"$2" ;;
  esac
}

# run_case TENANT_CERT ADMIN_CERT [ENV...]: certificate names are "expired", "valid", "empty" or "none".
run_case() {
  local tenant="$1" admin="$2"
  shift 2
  rm -rf "${work}/stub"
  mkdir "${work}/stub"
  write_secret "${tenant}" "${work}/stub/secret-istio-tenant-gateway"
  write_secret "${admin}" "${work}/stub/secret-istio-admin-gateway"
  set +e
  env "$@" STUB_DIR="${work}/stub" PATH="${work}/bin:${PATH}" bash "${script}" >"${work}/stub/out" 2>&1
  status=$?
  set -e
}
patched() { [[ -f "${work}/stub/patch-$1" ]]; }
no_calls() { [[ ! -s "${work}/stub/calls" ]]; }
both_patched() { [[ -f "${work}/stub/patch-istio-tenant-gateway" && -f "${work}/stub/patch-istio-admin-gateway" ]]; }
no_patch() { ! compgen -G "${work}/stub/patch-*" >/dev/null; }
exited_zero_and_no_patch() { [[ "${status}" -eq 0 ]] && no_patch; }
lasts_days() { ! openssl x509 -checkend 864000 -noout -in "${new_crt}"; }

# 1. Not requested: nothing is read or written, whatever the certificates are.
run_case expired expired REFRESH_EXPIRED_GATEWAY_CERTS=false
check "not requested: exits 0" "$(yesno test "${status}" -eq 0)"
check "not requested: kubectl is never called" "$(yesno no_calls)"
run_case expired expired
check "unset: kubectl is never called" "$(yesno no_calls)"
run_case expired expired REFRESH_EXPIRED_GATEWAY_CERTS=TRUE
check "only exactly 'true' requests it" "$(yesno no_calls)"

# 2. Requested but both certificates are valid: no patch.
run_case valid valid REFRESH_EXPIRED_GATEWAY_CERTS=true
check "valid certificates: exits 0" "$(yesno test "${status}" -eq 0)"
check "valid certificates: no patch" "$(yesno no_patch)"

# 3. One expired certificate: both gateways get the new certificate.
run_case expired valid REFRESH_EXPIRED_GATEWAY_CERTS=true
check "one expired: exits 0" "$(yesno test "${status}" -eq 0)"
check "one expired: both secrets are patched" "$(yesno both_patched)"
check "one expired: both gateways get the same certificate" \
  "$(yesno cmp -s "${work}/stub/patch-istio-tenant-gateway" "${work}/stub/patch-istio-admin-gateway")"

new_crt="${work}/new.crt"
python3 -I - "${work}/stub/patch-istio-tenant-gateway" "${new_crt}" "${work}/new.key" <<'PY'
import base64, json, sys
patch = json.load(open(sys.argv[1]))
assert set(patch) == {"data"} and set(patch["data"]) == {"tls.crt", "tls.key"}
open(sys.argv[2], "wb").write(base64.b64decode(patch["data"]["tls.crt"]))
open(sys.argv[3], "wb").write(base64.b64decode(patch["data"]["tls.key"]))
PY
check "the patch holds only tls.crt and tls.key" "$([[ -s "${new_crt}" ]] && echo yes || echo no)"
check "the new certificate is not expired" "$(yesno openssl x509 -checkend 0 -noout -in "${new_crt}")"
check "the new certificate lasts days, not years" \
  "$(yesno lasts_days)"
sans="$(openssl x509 -in "${new_crt}" -noout -ext subjectAltName 2>/dev/null | tr -d ' \n')"
for name in '*.uds.dev' 'uds.dev' '*.admin.uds.dev'; do
  check "the new certificate names ${name}" "$([[ "${sans}" == *"DNS:${name}"* ]] && echo yes || echo no)"
done
check "the new certificate matches its key" \
  "$([[ "$(openssl x509 -in "${new_crt}" -noout -pubkey)" == "$(openssl pkey -in "${work}/new.key" -pubout)" ]] && echo yes || echo no)"

# 4. The key is never printed or put on a kubectl command line.
key_body="$(grep -v -- '-----' "${work}/new.key" | tr -d '\n' | cut -c1-40)"
check "the key is not in the output" "$([[ "$(cat "${work}/stub/out")" != *"${key_body}"* ]] && echo yes || echo no)"
check "the key is not on a kubectl command line" "$([[ "$(cat "${work}/stub/calls")" != *"${key_body}"* ]] && echo yes || echo no)"
check "kubectl only gets a patch file" "$([[ "$(cat "${work}/stub/calls")" == *"--patch-file"* ]] && echo yes || echo no)"

# 5. Both expired: replaced as well. A missing secret is not treated as expired.
run_case expired expired REFRESH_EXPIRED_GATEWAY_CERTS=true
check "both expired: both patched" "$(yesno both_patched)"
run_case none none REFRESH_EXPIRED_GATEWAY_CERTS=true
check "missing secrets: exits 0 and patches nothing" \
  "$(yesno exited_zero_and_no_patch)"
run_case empty empty REFRESH_EXPIRED_GATEWAY_CERTS=true
check "empty certificate data is not treated as expired" "$(yesno exited_zero_and_no_patch)"
run_case valid none REFRESH_EXPIRED_GATEWAY_CERTS=true
check "one valid and one missing: patches nothing" "$(yesno no_patch)"

# 6. Outside CI the certificate is not trusted, and the script says so.
run_case expired valid REFRESH_EXPIRED_GATEWAY_CERTS=true GITHUB_ACTIONS=false
check "outside CI it says the certificate is not trusted" "$([[ "$(cat "${work}/stub/out")" == *"not trusted here"* ]] && echo yes || echo no)"

# 7. A caller can ask to learn that the certificates were replaced.
marker="${work}/marker"
rm -f "${marker}"
run_case expired valid REFRESH_EXPIRED_GATEWAY_CERTS=true "REFRESH_EXPIRED_GATEWAY_CERTS_MARKER=${marker}"
check "replaced: the marker file exists" "$(yesno test -f "${marker}")"
rm -f "${marker}"
run_case valid valid REFRESH_EXPIRED_GATEWAY_CERTS=true "REFRESH_EXPIRED_GATEWAY_CERTS_MARKER=${marker}"
check "nothing replaced: no marker file" "$(yesno test ! -e "${marker}")"
rm -f "${marker}"
run_case expired valid REFRESH_EXPIRED_GATEWAY_CERTS=false "REFRESH_EXPIRED_GATEWAY_CERTS_MARKER=${marker}"
check "not requested: no marker file" "$(yesno test ! -e "${marker}")"

if ((failures > 0)); then
  echo "${failures} check(s) failed" >&2
  exit 1
fi
echo "all checks passed"
