#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# The TAK CA key, as the config image writes it, loads in the Pepr controller.
#
# The config image generates the CA with upstream's scripts on its own OpenSSL
# and publish-cert-configmap.sh then rewrites each private key as PKCS#8 with
# PBES2, AES-256-CBC and PBKDF2-HMAC-SHA256. The takserver-takclient operator
# reads that key in the Pepr controller, whose Node runtime links a different
# OpenSSL. This runs both ends with the two real images (ADR 27, issue #852):
#
# 1. In the config image: make a CA, normalize its key with the script in this
#    checkout (or the image's own copy, with PEPR_KEY_INTEROP_SCRIPT=image).
# 2. In the Pepr controller image: load the key with the operator's own
#    loadCa and issue a certificate with it.
# 3. Controls: a wrong passphrase is refused, and the same key encrypted with
#    3DES in the traditional format, which the normalization exists to
#    replace, is refused by the controller's OpenSSL.
#
# Usage: pepr-key-interop.sh [config-image] [controller-image]
# Needs docker and the pepr dependencies (npm ci in pepr/).
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "${here}/.." && pwd)"
tag="$(sed -n '/^variable "TAG"/,/^}/s/.*default *= *"\(.*\)".*/\1/p' "${root}/.github/container-and-chart/docker/docker-bake.hcl")"
pepr_version="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["dependencies"]["pepr"])' "${root}/pepr/package.json")"
config_image="${1:-ghcr.io/jonathanagustin/uds-takserver/takserver-config:${tag}}"
controller_image="${2:-ghcr.io/defenseunicorns/pepr/controller:v${pepr_version}}"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
mkdir -p "${work}/out" "${work}/legacy"
chmod 0777 "${work}/out"
ca_pass="interop-$(openssl rand -hex 8)"

# The normalization under test is the one in this checkout, mounted over the
# image's copy, so a change to the script is tested before an image carries
# it. PEPR_KEY_INTEROP_SCRIPT=image tests the copy the image shipped with.
script_source="${PEPR_KEY_INTEROP_SCRIPT:-checkout}"
script_mount=()
case "${script_source}" in
  checkout) script_mount=(-v "${root}/.github/container-and-chart/docker/publish-cert-configmap.sh:/candidate/publish-cert-configmap.sh:ro") ;;
  image) ;;
  *) echo "PEPR_KEY_INTEROP_SCRIPT must be checkout or image" >&2; exit 2 ;;
esac

echo "== config image: ${config_image} (normalization from the ${script_source})"
docker run --rm --entrypoint bash -v "${work}/out:/out" "${script_mount[@]}" -e "CAPASS=${ca_pass}" -e "PASS=leaf-${ca_pass}" \
  -e STATE=XX -e CITY=XX -e ORGANIZATIONAL_UNIT=UDS "${config_image}" -c '
    set -euo pipefail
    openssl version
    cp -r /opt/tak/certs /tmp/certs
    cd /tmp/certs
    ./makeRootCa.sh --ca-name interop-ca >/dev/null 2>&1
    script=./publish-cert-configmap.sh
    [[ -f /candidate/publish-cert-configmap.sh ]] && script=/candidate/publish-cert-configmap.sh
    sha256sum "${script}"
    PUBLISH_CERT_SOURCE_ONLY=1 . "${script}"
    normalize_generated_private_keys files
    openssl asn1parse -in files/ca-do-not-share.key | grep -E "PBES2|hmacWithSHA256|aes-256-cbc" | sed "s/.*:/normalized key uses /"
    cp files/ca-do-not-share.key files/ca.pem /out/
    chmod 0644 /out/*
  ' 2> >(grep -v setlocale >&2) | tee "${work}/config.out"
if [[ "${script_source}" == checkout ]]; then
  want="$(sha256sum "${root}/.github/container-and-chart/docker/publish-cert-configmap.sh" | cut -d' ' -f1)"
  grep -q "^${want}  /candidate/publish-cert-configmap.sh$" "${work}/config.out" \
    || { echo "the config image did not run the checkout's normalization script" >&2; exit 1; }
fi
for want in PBES2 hmacWithSHA256 aes-256-cbc; do
  openssl asn1parse -in "${work}/out/ca-do-not-share.key" | grep -q ":${want}$" \
    || { echo "the normalized key does not use ${want}" >&2; exit 1; }
done

# The operator code that reads the key, bundled so the controller image's own
# Node can run it.
cat >"${work}/load.ts" <<TS
import { readFileSync } from "node:fs";
import { issue, loadCa } from "${root}/pepr/capabilities/takclient-pki";
const [dir, pass] = process.argv.slice(2);
const read = (name: string) => readFileSync(dir + "/" + name, "utf8");
const ca = loadCa(read("ca.pem"), read("ca-do-not-share.key"), pass);
issue(ca, "interop-check", 1, new Date());
console.log("LOADED node " + process.version + " openssl " + process.versions.openssl);
TS
(cd "${root}/pepr" && npx esbuild "${work}/load.ts" --bundle --platform=node --format=cjs \
  --outfile="${work}/load.cjs" --log-level=error)
chmod 0644 "${work}/load.cjs"
controller() { # directory passphrase
  docker run --rm --entrypoint node -v "${work}/load.cjs:/load.cjs:ro" -v "$1:/data:ro" "${controller_image}" \
    /load.cjs /data "$2" 2>&1
}

echo "== Pepr controller image: ${controller_image}"
result="$(controller "${work}/out" "${ca_pass}")" || { echo "the controller could not load the CA key: ${result}" >&2; exit 1; }
grep -q "^LOADED " <<<"${result}" || { echo "unexpected output: ${result}" >&2; exit 1; }
echo "PASS the controller loads the normalized CA key and issues with it (${result#LOADED })"

if controller "${work}/out" wrong-passphrase >/dev/null; then
  echo "the controller loaded the key with a wrong passphrase" >&2
  exit 1
fi
echo "PASS a wrong passphrase is refused"

cp "${work}/out/ca.pem" "${work}/legacy/"
openssl pkey -in "${work}/out/ca-do-not-share.key" -passin "pass:${ca_pass}" -traditional -des3 \
  -passout "pass:${ca_pass}" -out "${work}/legacy/ca-do-not-share.key"
chmod 0644 "${work}/legacy/"*
grep -q "DES-EDE3-CBC" "${work}/legacy/ca-do-not-share.key"
if legacy="$(controller "${work}/legacy" "${ca_pass}")"; then
  echo "the controller loaded a 3DES key, so this control no longer shows what the normalization is for: ${legacy}" >&2
  exit 1
fi
grep -q "unsupported" <<<"${legacy}" || { echo "the 3DES key failed for another reason: ${legacy}" >&2; exit 1; }
echo "PASS the controller refuses the same key in the 3DES format the normalization replaces"
echo "pepr key interop: all checks passed"
