#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# A standalone TAK Server for the API suite: one server process group with an
# embedded Ignite and its own database, built from the upstream/takserver
# submodule with upstream's own docker bundle task.
#
# The package deploys TAK Server clustered (separate API, messaging and config
# pods with Ignite and NATS). This is the other shape, and the suite's
# password-mode baseline comes from it.
#
#   server.sh build   build takserver-docker-<version>.zip from the submodule
#   server.sh up      start the database and the server, add an admin user
#                     and an admin certificate, and write env.sh
#   server.sh test    run the API suite against it, once with the admin
#                     password and once with the admin certificate
#   server.sh down    remove the containers and the network
#
# State lives in ${STANDALONE_DIR:-<repo>/tests/.playwright/standalone}.
# Needs docker, git, openssl and keytool. `build` needs network access for
# Gradle and npm; set GRADLE_HOME_DIR to reuse a Gradle home between runs.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "${here}/../../.." && pwd)"
state="${STANDALONE_DIR:-${root}/tests/.playwright/standalone}"
submodule="${root}/upstream/takserver"
patches=()
for candidate in "${root}"/.github/container-and-chart/docker/*.patch; do
  [[ -f "${candidate}" ]] && patches+=("${candidate}")
done

# Temurin 17: TAK Server 5.7 does not compile on a newer JDK, and upstream's
# own Dockerfile runs on this image.
java_image="eclipse-temurin:17-jammy@sha256:96ac8197b2cbc2bb0f9fbcbf91dbb0015f43b3c76a1cb351892da12e7bb91bed"
# The PostGIS image this package ships.
db_image="ghcr.io/jonathanagustin/uds-takserver/postgis:18-3.6@sha256:cf3ad95f478365dbfd2c0fc6d0264853b5ae0812dce3a44f4c56f5f87bcc596a"
network="tak-standalone"
store_password=atakatak # the password in upstream's example configuration
db_password='standalone-db-pass'
admin_password='Standalone-Admin-2026!'

release() {
  sed -n '/^variable "TAG"/,/^}/s/.*default *= *"\(.*\)".*/\1/p' \
    "${root}/.github/container-and-chart/docker/docker-bake.hcl"
}

# Proxy settings and an extra CA, passed into containers only when the host
# has them. CI has neither.
passthrough=()
for name in HTTPS_PROXY HTTP_PROXY NO_PROXY https_proxy http_proxy no_proxy JAVA_TOOL_OPTIONS GRADLE_OPTS \
  npm_config_https_proxy npm_config_noproxy; do
  [[ -n "${!name:-}" ]] && passthrough+=(-e "${name}")
done
if [[ -n "${NODE_EXTRA_CA_CERTS:-}" && -r "${NODE_EXTRA_CA_CERTS}" ]]; then
  passthrough+=(-v "${NODE_EXTRA_CA_CERTS}:${NODE_EXTRA_CA_CERTS}:ro" -e NODE_EXTRA_CA_CERTS -e "SSL_CERT_FILE=${NODE_EXTRA_CA_CERTS}")
fi

# The submodule commit, plus a digest of the image build's source patches when
# there are any, so a changed patch is a different bundle.
source_id() {
  local sha
  sha="$(git -C "${submodule}" rev-parse HEAD)"
  if ((${#patches[@]} > 0)); then
    sha="${sha}-$(cat "${patches[@]}" | sha256sum | cut -c1-12)"
  fi
  printf '%s\n' "${sha}"
}

build() {
  local version sha
  version="$(release)"
  sha="$(source_id)"
  if [[ -s "${state}/bundle/${sha}.zip" ]]; then
    echo "standalone: bundle for ${sha} is already built"
    return
  fi
  rm -rf "${state}/src" "${state}/bundle"
  mkdir -p "${state}/src" "${state}/bundle" "${GRADLE_HOME_DIR:=${state}/gradle}"
  git -C "${submodule}" archive HEAD | tar -x -C "${state}/src"
  # The same source patches the image build applies, so the server under test
  # is the one the package ships and not plain upstream.
  local patch
  # The copy sits inside this repository. Without the ceiling git finds the
  # outer repository, takes the patch paths to be outside this directory, and
  # skips them without an error. The reverse check proves the change landed.
  for patch in "${patches[@]}"; do
    GIT_CEILING_DIRECTORIES="${state}" git -C "${state}/src" apply --check "${patch}"
    GIT_CEILING_DIRECTORIES="${state}" git -C "${state}/src" apply "${patch}"
    GIT_CEILING_DIRECTORIES="${state}" git -C "${state}/src" apply --reverse --check "${patch}"
    echo "standalone: applied $(basename "${patch}")"
  done
  # TAK's build reads its version from `git describe`, so the copy becomes one
  # commit tagged with the release, as the image Dockerfile does.
  # DISABLE_ESLINT_PLUGIN: see ../../../.github/container-and-chart/docker/Dockerfile.
  docker run --rm "${passthrough[@]}" -e DISABLE_ESLINT_PLUGIN=true -e "RELEASE=${version}" -e "SHA=${sha}" \
    -v "${GRADLE_HOME_DIR}:/root/.gradle" -v "${state}/src:/src" -w /src/src "${java_image}" bash -euc '
      apt-get -qq update >/dev/null && apt-get -qq install -y git patch >/dev/null
      git config --global --add safe.directory /src
      git init -q /src && git -C /src add -f -A
      git -C /src -c user.name=build -c user.email=build@localhost commit -q -m "TAK Server ${RELEASE} (${SHA})"
      git -C /src -c user.name=build -c user.email=build@localhost tag -a -m "${RELEASE}" "${RELEASE}"
      # npm runs scripts as the project directory owner when invoked as root.
      # Match Gradle ownership so React can clear its generated build directory.
      chown -R "$(id -u):$(id -g)" takserver-tool-ui
      ./gradlew --no-daemon -x test :takserver-package:buildDocker
      cp takserver-package/build/distributions/takserver-docker-*.zip "/src/bundle.zip"
      chmod -R a+rwX /src/bundle.zip'
  mv "${state}/src/bundle.zip" "${state}/bundle/${sha}.zip"
  docker run --rm -v "${state}:/state" "${java_image}" rm -rf /state/src
  echo "standalone: built ${state}/bundle/${sha}.zip"
}

leaf() { # name ca extended-key-usage [subject-alt-name]
  openssl req -newkey rsa:3072 -sha256 -nodes -keyout "$1.key" -out "$1.csr" -subj "/CN=$1" 2>/dev/null
  openssl x509 -req -sha256 -in "$1.csr" -CA "$2.pem" -CAkey "$2.key" -CAcreateserial -out "$1.pem" -days 2 \
    -extfile <(printf '%s\n' 'basicConstraints=critical,CA:FALSE' \
      'keyUsage=critical,digitalSignature,keyEncipherment' "extendedKeyUsage=$3" ${4:+"subjectAltName=$4"}) 2>/dev/null
}

up() {
  local sha bundle tak files address
  sha="$(source_id)"
  bundle="${state}/bundle/${sha}.zip"
  [[ -s "${bundle}" ]] || { echo "standalone: run \`server.sh build\` first" >&2; exit 1; }
  down
  rm -rf "${state}/run"
  mkdir -p "${state}/run/pki"
  (cd "${state}/run" && unzip -q "${bundle}" && mv takserver-docker-*/tak tak && rm -rf takserver-docker-*)
  tak="${state}/run/tak"
  files="${tak}/certs/files"
  mkdir -p "${files}" "${tak}/logs"

  (
    cd "${state}/run/pki"
    openssl req -x509 -newkey rsa:3072 -sha256 -nodes -keyout ca.key -out ca.pem -days 2 \
      -subj "/O=TAK/OU=standalone/CN=standalone CA" 2>/dev/null
    leaf takserver ca serverAuth,clientAuth DNS:tak-standalone,DNS:localhost
    leaf admin ca clientAuth
    openssl pkcs12 -export -name takserver -inkey takserver.key -in takserver.pem -certfile ca.pem \
      -out takserver.p12 -passout "pass:${store_password}"
    keytool -importkeystore -noprompt -srckeystore takserver.p12 -srcstoretype PKCS12 \
      -srcstorepass "${store_password}" -destkeystore "${files}/takserver.jks" -deststoretype JKS \
      -deststorepass "${store_password}" -destkeypass "${store_password}" >/dev/null 2>&1
    for store in truststore-root fed-truststore; do
      keytool -importcert -noprompt -alias root -file ca.pem -keystore "${files}/${store}.jks" -storetype JKS \
        -storepass "${store_password}" >/dev/null 2>&1
    done
    cp admin.pem "${files}/admin.pem"
    # The CA key, so the server can sign enrollment requests.
    openssl pkcs12 -export -name ca -inkey ca.key -in ca.pem -out ca-signing.p12 -passout "pass:${store_password}"
    keytool -importkeystore -noprompt -srckeystore ca-signing.p12 -srcstoretype PKCS12 \
      -srcstorepass "${store_password}" -destkeystore "${files}/ca-signing.jks" -deststoretype JKS \
      -deststorepass "${store_password}" -destkeypass "${store_password}" >/dev/null 2>&1
  )

  # Upstream's example configuration, with the database it should use. The
  # Ignite configuration is staged so no process races to create it.
  # Give the QoS test a rule that applies even with no streaming clients.
  sed -e "s#tak-database:5432#tak-standalone-db:5432#" -e "s#password=\"\"#password=\"${db_password}\"#" \
    -e 's#^\([[:space:]]*\)</filter>$#\1<qos><dosRateLimiter enabled="false"><dosLimitRule clientThresholdCount="0" messageLimitPerInterval="10000"/></dosRateLimiter></qos></filter>#' \
    "${tak}/CoreConfig.example.xml" >"${tak}/CoreConfig.xml"
  grep -q "tak-standalone-db:5432" "${tak}/CoreConfig.xml" \
    || { echo "standalone: the example configuration no longer names tak-database:5432" >&2; exit 1; }
  # Certificate enrollment, as the package configures it: the example
  # configuration has no signing CA, so no client could enroll.
  signing="<certificateSigning CA=\"TAKServer\"><certificateConfig><nameEntries><nameEntry name=\"O\" value=\"TAK\"/><nameEntry name=\"OU\" value=\"standalone\"/></nameEntries></certificateConfig><TAKServerCAConfig keystore=\"JKS\" keystoreFile=\"certs/files/ca-signing.jks\" keystorePass=\"${store_password}\" validityDays=\"30\" signatureAlg=\"SHA256WithRSA\"/></certificateSigning>"
  sed -i "s#^\\([[:space:]]*\\)<security>#\\1${signing}\\n\\1<security>#" "${tak}/CoreConfig.xml"
  grep -q "<certificateSigning CA=\"TAKServer\">" "${tak}/CoreConfig.xml" \
    || { echo "standalone: the example configuration has no <security> element to place the signing CA before" >&2; exit 1; }
  cp "${tak}/TAKIgniteConfig.example.xml" "${tak}/TAKIgniteConfig.xml"
  chmod -R a+rwX "${state}/run"

  docker network create "${network}" >/dev/null
  docker run -d --name tak-standalone-db --network "${network}" -e POSTGRES_USER=martiuser \
    -e "POSTGRES_PASSWORD=${db_password}" -e POSTGRES_DB=cot "${db_image}" >/dev/null
  for _ in $(seq 1 60); do
    docker exec tak-standalone-db pg_isready -U martiuser -d cot >/dev/null 2>&1 && break
    sleep 2
  done
  docker run --rm --network "${network}" -v "${tak}:/opt/tak" -w /opt/tak/db-utils "${java_image}" \
    java -jar SchemaManager.jar -url jdbc:postgresql://tak-standalone-db:5432/cot -user martiuser \
    -password "${db_password}" upgrade | tail -n 1

  # Heaps are capped: upstream sizes them from the host's memory.
  docker run -d --name tak-standalone --hostname tak-standalone --network "${network}" --memory 5g \
    -e CONFIG_MAX_HEAP=256 -e API_MAX_HEAP=1024 -e MESSAGING_MAX_HEAP=1024 -e PLUGIN_MANAGER_MAX_HEAP=192 \
    -e RETENTION_MAX_HEAP=128 -v "${tak}:/opt/tak" "${java_image}" \
    /bin/bash -c '/opt/tak/configureInDocker.sh init &>> /opt/tak/logs/takserver.log' >/dev/null
  address="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' tak-standalone)"

  echo "standalone: waiting for the web connector on ${address}:8446"
  for _ in $(seq 1 120); do
    curl -sk --noproxy '*' --max-time 5 -o /dev/null "https://${address}:8446/" && break
    [[ "$(docker inspect -f '{{.State.Running}}' tak-standalone)" == true ]] \
      || { echo "standalone: the server container exited" >&2; docker logs tak-standalone | tail -20 >&2; exit 1; }
    sleep 5
  done
  # UserManager needs the server's Ignite; retry until it answers.
  for _ in $(seq 1 30); do
    if docker exec tak-standalone bash -c "cd /opt/tak && . ./setenv.sh >/dev/null 2>&1 \
      && java -Xmx256m -jar utils/UserManager.jar usermod -A -p '${admin_password}' admin \
      && java -Xmx256m -jar utils/UserManager.jar certmod -A certs/files/admin.pem" >/dev/null 2>&1; then
      break
    fi
    sleep 5
  done
  for _ in $(seq 1 60); do
    code="$(curl -sk --noproxy '*' --max-time 8 -o /dev/null -w '%{http_code}' \
      --cert "${state}/run/pki/admin.pem" --key "${state}/run/pki/admin.key" \
      "https://${address}:8443/Marti/api/version" || true)"
    [[ "${code}" == 200 ]] && break
    sleep 5
  done
  [[ "${code}" == 200 ]] || { echo "standalone: the API did not answer the admin certificate (last ${code})" >&2; exit 1; }

  cat >"${state}/env.sh" <<ENV
# Written by server.sh up. Source it, then run the suite from tests/.
export TAK_VERSION="$(release)"
export TAK_STANDALONE_ADDRESS="${address}"
export TAK_BASE_URL="https://${address}:8446"
export TAK_ADMIN_PASSWORD='${admin_password}'
export TAK_STANDALONE_CERT_URL="https://${address}:8443"
export TAK_STANDALONE_CLIENT_CERT="${state}/run/pki/admin.pem"
export TAK_STANDALONE_CLIENT_KEY="${state}/run/pki/admin.key"
# This server has a signing CA and can be thrown away, so the suite may enroll
# a certificate and write the security and federation configuration back.
export TAK_SIGNING_CA=1
export TAK_API_ALLOW_CONFIG_WRITES=1
export NO_PROXY="${address},\${NO_PROXY:-}"
export no_proxy="${address},\${no_proxy:-}"
ENV
  echo "standalone: up at ${address}; environment in ${state}/env.sh"
}

down() {
  docker rm -f tak-standalone tak-standalone-db >/dev/null 2>&1 || true
  docker network rm "${network}" >/dev/null 2>&1 || true
}

suite() {
  [[ -r "${state}/env.sh" ]] || { echo "standalone: run \`server.sh up\` first" >&2; exit 1; }
  # shellcheck disable=SC1091 # written by up
  . "${state}/env.sh"
  export RUN_TAK_API_MUTATION_E2E=1 # this server exists only for the suite
  cd "${root}/tests"
  local failures=0
  echo "=== password login on 8446"
  pnpm exec playwright test --config playwright.crud.config.ts --project=api || failures=$((failures + 1))
  echo "=== admin certificate on 8443"
  # A standalone server serves the whole API on 8446, so that is also the
  # route for requests with no credentials. It has no enrollment-only
  # connector, so TAK_HTTPS_URL stays unset.
  # These variables are exported by env.sh above.
  # shellcheck disable=SC2154
  TAK_CERT_URL="${TAK_STANDALONE_CERT_URL}" TAK_SSO_URL="${TAK_BASE_URL}" \
    TAK_CLIENT_CERT="${TAK_STANDALONE_CLIENT_CERT}" TAK_CLIENT_KEY="${TAK_STANDALONE_CLIENT_KEY}" \
    pnpm exec playwright test --config playwright.crud.config.ts --project=api || failures=$((failures + 1))
  echo "standalone: ${failures} of 2 runs failed"
  return "$((failures > 0))"
}

case "${1:-}" in
  build) build ;;
  up) up ;;
  test) suite ;;
  down) down ;;
  *)
    echo "usage: server.sh build|up|test|down" >&2
    exit 2
    ;;
esac
