#!/bin/bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Start the four Federation Hub processes and stop the container when any of
# them stops.
#
# Upstream's configureInDocker.sh starts them a few seconds apart and then
# runs `tail -f /dev/null`, so a process that dies leaves a container that
# still looks healthy. The policy manager owns the Ignite server the other
# three join as clients, so this starts it first and waits for its listener
# instead of sleeping.
#
# The java commands are the ones in upstream's federation-hub-*.sh scripts,
# with two changes: temporary files go to /tmp instead of /opt/tak, and each
# heap has a fixed default instead of a share of the host's memory.
set -euo pipefail

hub=/opt/tak/federation-hub

# data/ is where a volume is mounted. A new volume is empty, and the policy
# manager expects the policies directory to exist.
mkdir -p "${hub}/data/policies"
ignite_port="${FEDHUB_IGNITE_PORT:-48500}"
ignite_wait="${FEDHUB_IGNITE_WAIT_SECONDS:-180}"

export JDK_JAVA_OPTIONS="-Dio.netty.tmpdir=/tmp -Djava.io.tmpdir=/tmp -Dio.netty.native.workdir=/tmp -DIGNITE_UPDATE_NOTIFIER=false"

# The UI authorizes administrators by certificate fingerprint. Add the
# certificate named here on every start: the manager skips one that is
# already listed, so a rotated certificate is picked up and others are kept.
if [[ -n "${FEDHUB_ADMIN_CERT:-}" ]]; then
  output="$(java -Xmx128m -jar "${hub}/jars/federation-hub-manager.jar" "${FEDHUB_ADMIN_CERT}" "${hub}/authorized_users.yml" 2>&1)"
  printf '%s\n' "${output}"
  case "${output}" in
    *"Successfully added authorized user"* | *"User is already authorized"*) ;;
    *)
      echo "supervise: could not authorize ${FEDHUB_ADMIN_CERT}" >&2
      exit 1
      ;;
  esac
fi

declare -A names=()

start() {
  local name="$1"
  shift
  "$@" &
  names[$!]="${name}"
  echo "supervise: started ${name} (pid $!)"
}

stop_all() {
  local pid
  for pid in "${!names[@]}"; do
    kill -TERM "${pid}" 2>/dev/null || true
  done
}
trap 'stop_all; wait || true; exit 143' TERM INT

start policy java "-Xmx${POLICY_MAX_HEAP:-192}m" \
  "-Dlogging.config=${hub}/configs/logback-policy.xml" \
  -jar "${hub}/jars/federation-hub-policy.jar"
policy_pid=$!

waited=0
until (exec 3<>"/dev/tcp/127.0.0.1/${ignite_port}") 2>/dev/null; do
  if ! kill -0 "${policy_pid}" 2>/dev/null; then
    echo "supervise: the policy manager exited before its Ignite listener opened" >&2
    exit 1
  fi
  if ((waited >= ignite_wait)); then
    echo "supervise: no Ignite listener on ${ignite_port} after ${ignite_wait}s" >&2
    stop_all
    exit 1
  fi
  sleep 1
  waited=$((waited + 1))
done
echo "supervise: Ignite listener on ${ignite_port} after ${waited}s"

start broker java "-Xmx${BROKER_MAX_HEAP:-384}m" \
  "-Dlogging.config=${hub}/configs/logback-broker.xml" \
  --add-opens java.base/jdk.internal.misc=ALL-UNNAMED \
  -Dio.netty.tryReflectionSetAccessible=true \
  -jar "${hub}/jars/federation-hub-broker.jar"
start ui java "-Xmx${UI_MAX_HEAP:-256}m" \
  "-Dlogging.config=${hub}/configs/logback-ui.xml" \
  -jar "${hub}/jars/federation-hub-ui.war"
start plugin-manager java "-Xmx${PLUGIN_MANAGER_MAX_HEAP:-192}m" \
  "-Dlogging.config=${hub}/configs/logback-plugin-manager.xml" \
  -jar "${hub}/jars/federation-hub-plugin-manager.jar"

status=0
exited=""
wait -n -p exited || status=$?
echo "supervise: ${names[${exited:-0}]:-a process} exited with status ${status}; stopping the hub" >&2
stop_all
wait || true
exit 1
