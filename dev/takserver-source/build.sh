#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
set -euo pipefail

source_commit=a116b5e4193f8edf4482cf24f8be28e996ffd9a5
source_tag=5.6-RELEASE-35
java_index=sha256:8fa8154a51eb54bcc7d2579576ed1003beeb81e1efd6b9b2e2bee92d3e42ece3
flavor="${1:-upstream}"
case "${flavor}" in
  upstream) image="takserver-source:${source_tag}-chart" ;;
  unicorn) image="takserver-source:${source_tag}-unicorn" ;;
  *) printf 'Usage: %s [upstream|unicorn]\n' "$0" >&2; exit 2 ;;
esac
recipe="$(cd "$(dirname "$0")" && pwd)"
trial="$(mktemp -d "${TMPDIR:-/tmp}/takserver-source-build.XXXXXX")"
printf 'Build files are retained at %s\n' "${trial}"

git clone --depth 1 --branch "${source_tag}" https://github.com/TAK-Product-Center/Server.git "${trial}/source"
if [[ "$(git -C "${trial}/source" rev-parse HEAD)" != "${source_commit}" ]]; then
  echo "Public source tag does not match the pinned commit" >&2
  exit 1
fi

# Gradle 8.10.2 binary distribution, https://gradle.org/release-checksums/#v8.10.2.
printf '\ndistributionSha256Sum=%s\n' 31c55713e40233a8303827ceb42ca48a47267a0ad4bab9177123121e71524c26 \
  >> "${trial}/source/src/gradle/wrapper/gradle-wrapper.properties"

docker run --rm --mount "type=bind,src=${trial}/source,dst=/src" --workdir /src/src \
  "eclipse-temurin:17-jdk-jammy@${java_index}" bash -ec '
    apt-get update -qq
    apt-get install -y --no-install-recommends patch git
    exec ./gradlew --no-daemon --max-workers=2 :takserver-package:buildFullDocker -x test
  '

archive="takserver-docker-full-${source_tag}"
bundle="${trial}/source/src/takserver-package/build/distributions/${archive}.zip"
unzip -q "${bundle}" -d "${trial}"
mkdir -p "${trial}/${archive}/source-notices"
cp "${trial}/source/"{LICENSE.md,LICENSE.txt,THIRDPARTY.md} "${trial}/${archive}/source-notices/"
openssl dgst -sha256 "${bundle}" > "${trial}/bundle-sha256.txt"
docker build --build-arg "TAK_RUNTIME_FLAVOR=${flavor}" \
  --label "org.opencontainers.image.revision=${source_commit}" \
  --label org.opencontainers.image.source=https://github.com/TAK-Product-Center/Server \
  --file "${recipe}/Dockerfile" --tag "${image}" "${trial}/${archive}"
docker run --rm --network none --user 1001:0 --entrypoint /bin/bash "${image}" -ec '
  test -x /opt/tak/configureInDocker.sh
  test -r /opt/tak/db-utils/SchemaManager.jar
  cmp /opt/tak/TAKIgniteConfig.example.xml /opt/tak/TAKIgniteConfig.xml
  touch /opt/tak/logs/.chart-write-test
  mkdir -p "${IGNITE_WORK_DIR}"
'
docker image inspect "${image}" --format '{{.Id}} {{.Os}}/{{.Architecture}}' | tee "${trial}/image-identity.txt"
if [[ "${flavor}" == unicorn ]]; then
  docker run --rm --network none --entrypoint apk "${image}" info -vv \
    | LC_ALL=C sort > "${trial}/distribution-packages.txt"
else
  # dpkg-query expands the fields after the format reaches the container.
  # shellcheck disable=SC2016
  docker run --rm --network none --entrypoint dpkg-query "${image}" \
    -W -f='${binary:Package}\t${Version}\t${source:Package}\t${source:Version}\n' \
    | LC_ALL=C sort > "${trial}/distribution-packages.tsv"
fi
