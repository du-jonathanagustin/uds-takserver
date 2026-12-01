#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# bundle/uds-bundle.yaml adds two inputs under coreConfig.network.inputs:
#
#   ci-input   8189  allowFrom: pods labeled app=input-client, running as
#                    ServiceAccount input-client, in takserver-input-test
#   ci-closed  8190  no allowFrom
#
# This checks who can reach them on the running cluster:
#
#   1. both ports are listening inside the messaging pod, so a refusal below is
#      the network's and not a closed port;
#   2. a labeled pod in the allowed namespace completes a TLS handshake on 8189
#      with the admin certificate;
#   3. a pod in the same namespace without the label cannot connect to 8189;
#   3b. a labeled pod running as another ServiceAccount cannot connect either;
#   4. the labeled pod cannot connect to 8190, and no NetworkPolicy in the
#      takserver namespace names that port.
#
# Like coreconfig-values.sh, it skips the live checks when the messaging pod
# started before these values were deployed.
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="$(mktemp -d)"
ns="takserver-input-test"

kubectl=(uds zarf tools kubectl)
if [[ -n "${KUBECTL:-}" ]]; then
  read -r -a kubectl <<<"${KUBECTL}"
fi
k() { "${kubectl[@]}" "$@"; }

# shellcheck disable=SC2329 # called by the EXIT trap
cleanup() {
  rm -rf "${work}"
  k delete namespace "${ns}" --ignore-not-found --wait=false >/dev/null 2>&1 || true
}
trap cleanup EXIT

failures=0
pass() { printf 'PASS %s\n' "$*"; }
fail() {
  printf 'FAIL %s\n' "$*"
  failures=$((failures + 1))
}
finish() {
  printf 'coreconfig-inputs: %s failed\n' "${failures}"
  exit "$((failures > 0))"
}

open_port="8189"
closed_port="8190"
host="takserver-inputs.takserver.svc.cluster.local"

k get configmap core-config -n takserver -o jsonpath='{.data.CoreConfig\.xml}' >"${work}/configmap.xml"
for name in ci-input ci-closed; do
  if grep -q -F -- "<input _name=\"${name}\"" "${work}/configmap.xml"; then
    pass "the core-config ConfigMap carries input ${name}"
  else
    fail "the core-config ConfigMap does not carry input ${name}"
  fi
done

# No NetworkPolicy may name the port of the input with no allowFrom, and one
# must name the open port with both a namespace and a pod selector.
k get networkpolicy -n takserver -o json >"${work}/netpol.json"
if python3 - "${work}/netpol.json" "${open_port}" "${closed_port}" "${ns}" <<'PY'; then
import json
import sys

items = json.load(open(sys.argv[1], encoding="utf-8"))["items"]
open_port, closed_port, namespace = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
problems = []
open_rules = []
for policy in items:
    name = policy["metadata"]["name"]
    selects = policy["spec"].get("podSelector", {}).get("matchLabels", {})
    for rule in policy["spec"].get("ingress", []):
        ports = [p.get("port") for p in rule.get("ports", [])]
        if closed_port in ports:
            problems.append(f"{name} allows ingress on {closed_port}")
        if open_port in ports:
            open_rules.append((name, selects, rule.get("from", [])))
if not open_rules:
    problems.append(f"no NetworkPolicy allows ingress on {open_port}")
for name, selects, sources in open_rules:
    if selects != {"app": "takserver-messaging"}:
        problems.append(f"{name} selects {selects}, not the messaging pods")
    for source in sources:
        ns_labels = source.get("namespaceSelector", {}).get("matchLabels", {})
        pod_labels = source.get("podSelector", {}).get("matchLabels", {})
        if ns_labels != {"kubernetes.io/metadata.name": namespace} or pod_labels != {"app": "input-client"}:
            problems.append(f"{name} admits {source}, not only app=input-client in {namespace}")
    if not sources:
        problems.append(f"{name} admits every source on {open_port}")
if problems:
    sys.exit("\n".join(problems))
PY
  pass "the NetworkPolicies open ${open_port} only to app=input-client in ${ns}, and none names ${closed_port}"
else
  fail "the NetworkPolicies in takserver do not match the allowFrom lists"
fi

k exec deploy/takserver-messaging -n takserver -c takserver-messaging -- cat /conf/CoreConfig.xml >"${work}/running.xml"
if ! grep -q -F -- '<input _name="ci-input"' "${work}/running.xml"; then
  echo "SKIP live connections: the takserver-messaging pod started before these inputs were deployed"
  finish
fi

listening=1
for port in "${open_port}" "${closed_port}"; do
  if k exec deploy/takserver-messaging -n takserver -c takserver-messaging -- \
    port-open 2 127.0.0.1 "${port}" >/dev/null 2>&1; then
    pass "TAK Server is listening on ${port} inside the messaging pod"
  else
    fail "TAK Server is not listening on ${port} inside the messaging pod"
    listening=0
  fi
done
if [[ "${listening}" -eq 0 ]]; then
  finish
fi

# The client pods need bash and curl. The takserver-config image has both; the
# API image has neither.
image="$(k get deployment takserver-config -n takserver \
  -o "jsonpath={.spec.template.spec.containers[?(@.name=='takserver-config')].image}")"
cert_dir="$("${script_dir}/extract-certs.sh")"
admin_pass="$("${script_dir}/keystore-pass.sh")"

k delete namespace "${ns}" --ignore-not-found --wait=true >/dev/null 2>&1 || true
k apply -f - >/dev/null <<YAML
apiVersion: v1
kind: Namespace
metadata:
  name: ${ns}
  labels:
    istio.io/dataplane-mode: ambient
YAML
# The image is in the cluster's own registry, and the Zarf agent points new
# pods at its private-registry pull secret. A namespace made here does not
# have that secret yet, so it is copied from the takserver namespace along
# with any the takserver-api Deployment names.
pull_secrets="private-registry $(k get deployment takserver-api -n takserver -o 'jsonpath={.spec.template.spec.imagePullSecrets[*].name}')"
pull_yaml=""
for secret in ${pull_secrets}; do
  if ! k get secret "${secret}" -n takserver -o json >"${work}/pull.json" 2>/dev/null; then
    continue
  fi
  python3 - "${work}/pull.json" "${ns}" <<'PY' | k apply -f - >/dev/null
import json
import sys

doc = json.load(open(sys.argv[1], encoding="utf-8"))
doc["metadata"] = {"name": doc["metadata"]["name"], "namespace": sys.argv[2]}
json.dump(doc, sys.stdout)
PY
  pull_yaml="${pull_yaml}
    - name: ${secret}"
done
k create secret generic input-client-cert -n "${ns}" \
  --from-file=admin.pem="${TAK_CLIENT_CERT:-${cert_dir}/admin.pem}" \
  --from-file=admin.key="${TAK_CLIENT_KEY:-${cert_dir}/admin.key}" >/dev/null

client_pod() {
  local name="$1" labels="$2" account="$3"
  cat <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: ${name}
  namespace: ${ns}
  labels: ${labels}
spec:
  serviceAccountName: ${account}
  automountServiceAccountToken: false
  restartPolicy: Never
  imagePullSecrets: ${pull_yaml:-[]}
  securityContext:
    runAsNonRoot: true
    runAsUser: 1001
    runAsGroup: 1001
    fsGroup: 1001
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: client
      image: ${image}
      imagePullPolicy: IfNotPresent
      command: ["bash", "-c", "sleep 900"]
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
      resources:
        requests: {cpu: 25m, memory: 64Mi}
        limits: {cpu: 200m, memory: 128Mi}
      volumeMounts:
        - {name: tmp, mountPath: /tmp}
        - {name: cert, mountPath: /cert, readOnly: true}
  volumes:
    - name: tmp
      emptyDir: {}
    - name: cert
      secret:
        secretName: input-client-cert
YAML
}
# Three clients. Only the first has both the label the NetworkPolicy selects
# and the ServiceAccount the AuthorizationPolicy names.
k create serviceaccount input-client -n "${ns}" >/dev/null
k create serviceaccount other-client -n "${ns}" >/dev/null
client_pod labeled '{app: input-client}' input-client | k apply -f - >/dev/null
client_pod unlabeled '{app: other-client}' input-client | k apply -f - >/dev/null
client_pod other-identity '{app: input-client}' other-client | k apply -f - >/dev/null
if ! k wait pod/labeled pod/unlabeled pod/other-identity -n "${ns}" --for=condition=Ready --timeout=180s >/dev/null; then
  k describe pod -n "${ns}" | tail -40 >&2
  fail "the client pods did not start in ${ns}"
  finish
fi

# Prints the seconds curl took to finish the TLS handshake; 0.000000 means it
# never finished one. The input speaks CoT and not HTTP, so the exit status
# after the handshake says nothing and is ignored.
handshake() {
  local pod="$1" port="$2"
  k exec "${pod}" -n "${ns}" -c client -- curl -k -sS -o /dev/null --max-time 10 \
    --cert /cert/admin.pem --key /cert/admin.key --pass "${admin_pass}" \
    -w '%{time_appconnect}' "https://${host}:${port}/" 2>/dev/null || true
}
completed() { [[ "$1" =~ ^[0-9.]+$ && "$1" != "0.000000" && "$1" != "0.000" ]]; }

# A new policy can take a moment to reach the node, so the allowed case polls.
took=""
for _ in 1 2 3 4 5 6; do
  took="$(handshake labeled "${open_port}")"
  completed "${took}" && break
  sleep 5
done
if completed "${took}"; then
  pass "the labeled pod completed a TLS handshake on ${open_port} (${took}s)"
else
  fail "the labeled pod could not complete a TLS handshake on ${open_port}"
fi

took="$(handshake unlabeled "${open_port}")"
if completed "${took}"; then
  fail "a pod without the label completed a TLS handshake on ${open_port}"
else
  pass "a pod in the same namespace without the label cannot connect to ${open_port}"
fi

took="$(handshake other-identity "${open_port}")"
if completed "${took}"; then
  fail "a labeled pod running as another ServiceAccount completed a TLS handshake on ${open_port}"
else
  pass "a labeled pod running as another ServiceAccount cannot connect to ${open_port}"
fi

took="$(handshake labeled "${closed_port}")"
if completed "${took}"; then
  fail "the labeled pod completed a TLS handshake on ${closed_port}, which has no allowFrom"
else
  pass "the labeled pod cannot connect to ${closed_port}, which has no allowFrom"
fi

finish
