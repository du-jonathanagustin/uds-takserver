#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
set -euo pipefail

root=$1
version=29.6
case "$(uname -m)" in
  x86_64) arch=x86_64; digest=48785a926e73ffa3f68e2f22b14e7b849620c7a1d36809ac9249a5495e280323 ;;
  aarch64) arch=aarch_64; digest=2594ff4fcae8cb57310d394d0961b236190ad9c5efbfdf1f597ea471d424fe79 ;;
  *) echo "Unsupported protoc architecture" >&2; exit 1 ;;
esac

work=$(mktemp -d)
trap 'rm -rf -- "${work}"' EXIT
curl --fail --silent --show-error --location --retry 2 --max-time 60 \
  "https://github.com/protocolbuffers/protobuf/releases/download/v${version}/protoc-${version}-linux-${arch}.zip" \
  --output "${work}/protoc.zip"
printf '%s  %s\n' "${digest}" "${work}/protoc.zip" | sha256sum --check --status
unzip -q "${work}/protoc.zip" -d "${work}"

schemas=${root}/src/takserver-protobuf/src/main/proto
bindings=${root}/src/testing/load_test/protobuf_msg
"${work}/bin/protoc" -I "${schemas}" --python_out="${bindings}" "${schemas}"/*.proto
# protoc emits bare imports, while the tester imports protobuf_msg as a package.
sed -i -E 's/^import ([[:alnum:]_]+_pb2) as /from . import \1 as /' "${bindings}"/*_pb2.py
