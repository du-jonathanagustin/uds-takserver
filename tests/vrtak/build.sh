#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Builds vrtak-probe: commoncommo, the TAK client network library, with a
# small program that drives it the way VR-TAK does.
#
# VR-TAK ships commoncommo 1.17.1 as a Windows library. The source of 1.17.2
# is in the upstream/atak-civ submodule; the public headers of the two differ
# only in the patch number and two parameter names. takthirdparty builds it
# against quictls OpenSSL 3.0.14 and ngtcp2 1.6.0, whose archives in that
# submodule are Git LFS files this checkout does not fetch, so both are cloned
# at the same versions and checked against a pinned commit.
#
# Needs: git, a C++ compiler, make, autoconf, automake, libtool, pkg-config,
# protoc, and the development files for libxml2, libmicrohttpd, libcurl and
# protobuf. On Ubuntu:
#   apt-get install -y build-essential autoconf automake libtool pkg-config \
#     libxml2-dev libmicrohttpd-dev libcurl4-openssl-dev libprotobuf-dev protobuf-compiler
#
# Output: ${VRTAK_BUILD_DIR:-tests/.playwright/vrtak}/vrtak-probe
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "${here}/../.." && pwd)"
work="${VRTAK_BUILD_DIR:-${root}/tests/.playwright/vrtak}"
prefix="${work}/prefix"
commo_src="${root}/upstream/atak-civ/commoncommo/core"
jobs="$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2)"

openssl_tag=openssl-3.0.14-quic1
openssl_commit=312282b67c513f7e88729f43a6fe2f86e3659bec
ngtcp2_tag=v1.6.0
ngtcp2_commit=5f8bd54ad7e46d9d210b5caae70566d43c99a88a

[[ -f "${commo_src}/include/commo.h" ]] || {
  echo "vrtak: run \`git submodule update --init --depth 1 upstream/atak-civ\` first" >&2
  exit 1
}
mkdir -p "${work}" "${prefix}"

fetch() { # directory url tag commit
  if [[ ! -d "$1/.git" ]]; then
    git clone -q --depth 1 -b "$3" "$2" "$1"
  fi
  [[ "$(git -C "$1" rev-parse HEAD)" == "$4" ]] || {
    echo "vrtak: $3 of $2 is not commit $4" >&2
    exit 1
  }
}

if [[ ! -f "${prefix}/lib/libssl.a" ]]; then
  fetch "${work}/openssl" https://github.com/quictls/openssl "${openssl_tag}" "${openssl_commit}"
  (cd "${work}/openssl" && ./config --prefix="${prefix}" --libdir=lib no-shared no-tests >"${work}/openssl.log" 2>&1 \
    && make -s -j"${jobs}" >>"${work}/openssl.log" 2>&1 && make -s install_sw >>"${work}/openssl.log" 2>&1) \
    || { tail -30 "${work}/openssl.log" >&2; exit 1; }
  rm -rf "${work}/openssl" # only the installed libraries are kept
fi

if [[ ! -f "${prefix}/lib/libngtcp2_crypto_quictls.a" ]]; then
  fetch "${work}/ngtcp2" https://github.com/ngtcp2/ngtcp2 "${ngtcp2_tag}" "${ngtcp2_commit}"
  (cd "${work}/ngtcp2" && autoreconf -i >"${work}/ngtcp2.log" 2>&1 \
    && PKG_CONFIG_PATH="${prefix}/lib/pkgconfig" ./configure --with-openssl --disable-shared --enable-lib-only \
      --with-pic --prefix="${prefix}" >>"${work}/ngtcp2.log" 2>&1 \
    && make -s -j"${jobs}" >>"${work}/ngtcp2.log" 2>&1 && make -s install >>"${work}/ngtcp2.log" 2>&1) \
    || { tail -30 "${work}/ngtcp2.log" >&2; exit 1; }
  rm -rf "${work}/ngtcp2"
fi

# The submodule stays untouched: the library is built from a copy.
xml_flags="$(pkg-config --cflags libxml-2.0)"
if [[ ! -f "${work}/core/impl/libcommoncommo.a" ]]; then
  rm -rf "${work}/core"
  cp -r "${commo_src}" "${work}/core"
  # -Wno-error: upstream builds with -Werror against the compilers it tests.
  (cd "${work}/core/impl" && make -j"${jobs}" static TAKTHIRDPARTYDIR="${prefix}" PROTOC=protoc \
    COMMO_CXXFLAGS="${xml_flags} -fPIC -O1 -Wno-error" >"${work}/commo.log" 2>&1) \
    || { tail -30 "${work}/commo.log" >&2; exit 1; }
fi

# shellcheck disable=SC2086 # the pkg-config flags are several words
g++ -std=c++11 -O1 -o "${work}/vrtak-probe" "${here}/vrtak-probe.cpp" \
  -I"${work}/core/include" -I"${prefix}/include" ${xml_flags} \
  "${work}/core/impl/libcommoncommo.a" \
  "${prefix}/lib/libngtcp2.a" "${prefix}/lib/libngtcp2_crypto_quictls.a" \
  "${prefix}/lib/libssl.a" "${prefix}/lib/libcrypto.a" \
  -lmicrohttpd -lprotobuf-lite -lxml2 -lcurl -lpthread -ldl
echo "vrtak: built ${work}/vrtak-probe"
