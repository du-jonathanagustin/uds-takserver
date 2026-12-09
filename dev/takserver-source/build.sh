#!/bin/bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Build the pinned TAK Server source for the selected chart runtime.
set -euo pipefail

readonly SOURCE_URL=https://github.com/TAK-Product-Center/Server
readonly SOURCE_COMMIT=a116b5e4193f8edf4482cf24f8be28e996ffd9a5
readonly SOURCE_TAG=5.6-RELEASE-35
readonly JAVA_INDEX=sha256:8fa8154a51eb54bcc7d2579576ed1003beeb81e1efd6b9b2e2bee92d3e42ece3
readonly GRADLE_SHA256=31c55713e40233a8303827ceb42ca48a47267a0ad4bab9177123121e71524c26

flavor="${1:-upstream}"
case "${flavor}" in
  upstream) image="takserver-source:${SOURCE_TAG}-chart" ;;
  unicorn) image="takserver-source:${SOURCE_TAG}-unicorn" ;;
  *)
    printf 'Usage: %s [upstream|unicorn]\n' "$0" >&2
    exit 2
    ;;
esac
recipe="$(cd "$(dirname "$0")" && pwd)"
trial="$(mktemp -d "${TMPDIR:-/tmp}/takserver-source-build.XXXXXX")"
printf 'Build files are retained at %s\n' "${trial}"

git clone --depth 1 --branch "${SOURCE_TAG}" \
  "${SOURCE_URL}.git" "${trial}/source"
actual_commit="$(git -C "${trial}/source" rev-parse HEAD)"
if [[ "${actual_commit}" != "${SOURCE_COMMIT}" ]]; then
  echo "Public source tag does not match the pinned commit" >&2
  exit 1
fi

# Binary distribution checksum for Gradle 8.10.2.
# https://gradle.org/release-checksums/#v8.10.2
printf '\ndistributionSha256Sum=%s\n' "${GRADLE_SHA256}" \
  >> "${trial}/source/src/gradle/wrapper/gradle-wrapper.properties"

init_mount="type=bind,src=${recipe}/reproducible-archives.gradle"
init_mount+=",dst=/reproducible-archives.gradle,readonly"
docker run --rm --mount "type=bind,src=${trial}/source,dst=/src" \
  --mount "${init_mount}" \
  --workdir /src/src \
  "eclipse-temurin:17-jdk-jammy@${JAVA_INDEX}" bash -ec '
    apt-get update -qq
    apt-get install -y --no-install-recommends patch git
    git config --global --add safe.directory /src
    # npm runs scripts as the checkout owner. Match Gradle so React can
    # clean the temporary build directory on native Linux runners.
    chown -R "$(id -u):$(id -g)" takserver-tool-ui
    exec ./gradlew --no-daemon --max-workers=2 \
      --init-script /reproducible-archives.gradle \
      :takserver-package:buildFullDocker -x test
  '

archive="takserver-docker-full-${SOURCE_TAG}"
distributions="${trial}/source/src/takserver-package/build/distributions"
bundle="${distributions}/${archive}.zip"
unzip -q "${bundle}" -d "${trial}"
mkdir -p "${trial}/${archive}/source-notices"
cp "${trial}/source/"{LICENSE.md,LICENSE.txt,THIRDPARTY.md} \
  "${trial}/${archive}/source-notices/"
openssl dgst -sha256 "${bundle}" > "${trial}/bundle-sha256.txt"
cp "${recipe}/configure-in-docker.sh" "${trial}/${archive}/"
docker build --build-arg "TAK_RUNTIME_FLAVOR=${flavor}" \
  --label "org.opencontainers.image.revision=${SOURCE_COMMIT}" \
  --label "org.opencontainers.image.source=${SOURCE_URL}" \
  --file "${recipe}/Dockerfile" --tag "${image}" "${trial}/${archive}"
docker run --rm --network none --user 1001:0 \
  --entrypoint /bin/bash "${image}" -ec '
  test -x /opt/tak/configureInDocker.sh
  test -x /opt/tak/configureInDocker.upstream.sh
  test -w /opt/tak/conf
  test -w /opt/tak/work
  grep -Fq -- "-Dio.netty.native.workdir=/opt/tak/work " /opt/tak/setenv.sh
  test -r /opt/tak/db-utils/SchemaManager.jar
  cmp /opt/tak/TAKIgniteConfig.example.xml /opt/tak/TAKIgniteConfig.xml
  touch /opt/tak/logs/.chart-write-test
  mkdir -p "${IGNITE_WORK_DIR}"
'
docker image inspect "${image}" --format '{{.Id}} {{.Os}}/{{.Architecture}}' \
  | tee "${trial}/image-identity.txt"
if [[ "${flavor}" == unicorn ]]; then
  docker run --rm --network none --entrypoint apk "${image}" info -vv \
    | LC_ALL=C sort > "${trial}/distribution-packages.txt"
else
  # dpkg-query expands these fields inside the container.
  # shellcheck disable=SC2016
  package_format='${binary:Package}\t${Version}\t'
  # shellcheck disable=SC2016
  package_format+='${source:Package}\t${source:Version}\n'
  docker run --rm --network none --entrypoint dpkg-query "${image}" \
    -W -f="${package_format}" \
    | LC_ALL=C sort > "${trial}/distribution-packages.tsv"
fi
