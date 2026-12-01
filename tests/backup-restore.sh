#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Backup the takserver and cloudtak namespaces with Velero, delete them, restore
# them, and load the logical dumps back. Volumes are not in the backup
# (adr/0016-logical-db-dump.md). The client certificate used after the restore
# is the one copied out before the delete.
#
# Skips when the Velero Backup CRD is absent, which is the slim bundle.
# Deletes both namespaces. test:full-core runs this last.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${root}"

# The ownership observer already requires zero warnings/errors. Opt into the
# same gate here so its existing bounded diagnostic path runs on that failure.
case "${REQUIRE_CLEAN_BACKUP_RESTORE:-false}" in true | false) ;; *) exit 2 ;; esac

log="out/backup-restore.txt"
mkdir -p out
: > "${log}"

say() {
  printf '%sZ +%ss %s\n' "$(date -u +%H:%M:%S)" "${SECONDS}" "$*" | tee -a "${log}"
}

k() {
  local trial_context="${BACKUP_TRIAL_CONTEXT:-}"
  if [[ -n "${trial_context}" ]]; then
    [[ "${trial_context}" == k3d-uds ]] || return 1
    case "$1" in
      apply | create | delete | scale | patch | exec | cp)
        python3 "${root}/tests/ephemeral-cluster.py" verify --context "${trial_context}" >/dev/null || return 1
        ;;
      *) ;;
    esac
    command kubectl --context "${trial_context}" "$@"
    return
  fi
  if [[ -x ./zarf ]]; then
    ./zarf tools kubectl "$@"
  elif command -v uds >/dev/null 2>&1; then
    uds zarf tools kubectl "$@"
  else
    command kubectl "$@"
  fi
}

if ! k api-resources --api-group=velero.io 2>/dev/null | grep '^backups ' >/dev/null; then
  say "velero.io Backup is not installed; backup-restore skipped"
  exit 0
fi

# Full-core sets FILESYSTEM_BACKUP. Slim never reaches this point.
if ! k get daemonset node-agent -n velero >/dev/null 2>&1; then
  say "node-agent DaemonSet is missing; FILESYSTEM_BACKUP was not true" >&2
  exit 1
fi

run_id="${GITHUB_RUN_ID:-}"
if [[ -z "${run_id}" ]]; then
  run_id="$(date +%s)"
fi
attempt="${GITHUB_RUN_ATTEMPT:-1}"
run_id="$(printf '%s' "${run_id}" | tr -cd 'a-zA-Z0-9')"
attempt="$(printf '%s' "${attempt}" | tr -cd '0-9')"
# shellcheck source=tests/backup-names.sh
source "${root}/tests/backup-names.sh"

work="$(mktemp -d)"
cleanup() {
  rm -rf "${work}"
}
trap cleanup EXIT

# A Secret is about 1Mi. Base64 and metadata need room under that.
max_dump_bytes=700000

pod_name() {
  local ns="$1"
  local selector="$2"
  local fallback="$3"
  local name
  name="$(k get pod -n "${ns}" -l "${selector}" -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || true)"
  if [[ -z "${name}" ]]; then
    name="${fallback}"
  fi
  printf '%s\n' "${name}"
}

container_name() {
  local ns="$1"
  local pod="$2"
  k get pod -n "${ns}" "${pod}" -o jsonpath='{.spec.containers[0].name}'
}

# pg_dump or psql inside a pod that already has POSTGRES_PASSWORD, or none.
# The password stays in the pod. Stdout is the SQL or the query result.
in_pod() {
  local ns="$1"
  local pod="$2"
  local container="$3"
  shift 3
  # The single quotes are the script that runs inside the pod.
  # shellcheck disable=SC2016
  k exec -n "${ns}" "${pod}" -c "${container}" -- sh -c '
    if [ -n "${POSTGRES_PASSWORD:-}" ]; then
      export PGPASSWORD="${POSTGRES_PASSWORD}"
    fi
    exec "$@"
  ' sh "$@"
}

write_marker() {
  local ns="$1"
  local pod="$2"
  local container="$3"
  local user="$4"
  local db="$5"
  say "marker ${ns}/${db} ${note}"
  in_pod "${ns}" "${pod}" "${container}" \
    psql -h 127.0.0.1 -U "${user}" -d "${db}" -v ON_ERROR_STOP=1 \
    -c "CREATE TABLE IF NOT EXISTS uds_restore_marker (id text PRIMARY KEY, note text NOT NULL);" \
    -c "INSERT INTO uds_restore_marker (id, note) VALUES ('velero-restore-test', '${note}') ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note;"
}

read_marker() {
  local ns="$1"
  local pod="$2"
  local container="$3"
  local user="$4"
  local db="$5"
  in_pod "${ns}" "${pod}" "${container}" \
    psql -h 127.0.0.1 -U "${user}" -d "${db}" -tAc \
    "SELECT note FROM uds_restore_marker WHERE id = 'velero-restore-test'"
}

dump_db() {
  local ns="$1"
  local pod="$2"
  local container="$3"
  local user="$4"
  local db="$5"
  local dest="$6"
  say "pg_dump ${ns}/${db}"
  in_pod "${ns}" "${pod}" "${container}" \
    pg_dump -h 127.0.0.1 -U "${user}" -d "${db}" --no-owner --no-acl > "${dest}"
  # The Secret holds the gzip, as the dump CronJobs write it.
  gzip -9 -n -c "${dest}" > "${dest}.gz"
  local plain
  local bytes
  plain="$(wc -c < "${dest}" | tr -d ' ')"
  bytes="$(wc -c < "${dest}.gz" | tr -d ' ')"
  say "pg_dump ${ns}/${db} ${plain} bytes, ${bytes} gzipped"
  if [[ "${bytes}" -gt "${max_dump_bytes}" ]]; then
    say "gzipped dump is ${bytes} bytes, over ${max_dump_bytes}; a Secret cannot hold it" >&2
    exit 1
  fi
  if ! grep -q 'uds_restore_marker' "${dest}"; then
    say "dump of ${ns}/${db} has no marker table" >&2
    exit 1
  fi
}

store_secret() {
  local ns="$1"
  local name="$2"
  local file="$3"
  # Server-side apply: client-side apply copies the whole Secret into the
  # last-applied annotation, which is capped at 256KiB.
  k create secret generic "${name}" -n "${ns}" \
    --from-file=dump.sql.gz="${file}.gz" \
    --dry-run=client -o yaml | k apply --server-side --force-conflicts -f -
  say "Secret ${ns}/${name} stored"
}

# A PartiallyFailed backup only counts its errors in describe. The pod
# volume messages and the server's error lines say which item failed.
velero_details() {
  local kind="${1:-}"
  local name="${2:-}"
  local verb=""
  local server_pod=""
  case "${kind}" in
    backup.velero.io) verb="backup" ;;
    restore.velero.io) verb="restore" ;;
    *) ;;
  esac
  # The server image is also the CLI. describe --details lists each error,
  # and the logs say which item failed. Neither is in the CR status.
  local filter="${root}/.github/scripts/redact-then-filter.sh"
  # The Deployment selector may overlap the node-agent. Resolve its exact UID
  # ownership chain once and use only the unique live server pod for diagnostics.
  server_pod="$(k get deployment,replicaset,pod -n velero -o json 2>/dev/null \
    | python3 "${root}/.github/scripts/velero-server-pod.py")" || server_pod=""
  if [[ -n "${verb}" && -n "${server_pod}" ]]; then
    k exec -n velero "pod/${server_pod}" -c velero -- /velero "${verb}" describe "${name}" --details 2>&1 \
      | "${filter}" >&2 || echo "velero describe command or redaction failed" >&2
    # CLI transport errors need not be structured Velero log records. Keep the
    # redacted tail of the combined stream so those failures remain diagnosable.
    k exec -n velero "pod/${server_pod}" -c velero -- /velero "${verb}" logs "${name}" 2>&1 \
      | "${filter}" --tail 40 >&2 || echo "velero logs command or redaction failed" >&2
  fi
  k get podvolumebackups.velero.io,podvolumerestores.velero.io -n velero \
    -o custom-columns='KIND:.kind,NAME:.metadata.name,POD:.spec.pod.name,VOLUME:.spec.volume,PHASE:.status.phase,MESSAGE:.status.message' 2>/dev/null \
    | "${filter}" >&2 || echo "omitted unsanitizable volume list" >&2
  if [[ -n "${server_pod}" ]]; then
    k logs -n velero "pod/${server_pod}" -c velero 2>/dev/null \
      | "${filter}" --grep 'level=(error|warning)' --tail 40 >&2 || echo "omitted unsanitizable velero log" >&2
  else
    echo "Velero server diagnostics unavailable: no unique live owned server pod" >&2
  fi
  # The node-agent runs the data path; a canceled PVB says why only here,
  # and in the data-mover pod, which Velero deletes when it ends.
  echo "--- node-agent log (PVB/PVR, errors)" >&2
  k logs -n velero ds/node-agent 2>/dev/null \
    | "${filter}" --ignore-case --grep 'level=(error|warning)|cancel|podvolume|data path|exposer' --tail 60 >&2 \
    || echo "omitted unsanitizable node-agent log" >&2
  local pod
  for pod in $(k get pods -n velero -l app.kubernetes.io/component=velero-data-mover -o name 2>/dev/null); do
    echo "--- ${pod}" >&2
    k logs -n velero "${pod}" --all-containers 2>/dev/null \
      | "${filter}" --tail 200 >&2 || echo "omitted unsanitizable data-mover log" >&2
  done
}

wait_phase() {
  local kind="$1"
  local name="$2"
  local tries="$3"
  local phase
  local _
  for _ in $(seq 1 "${tries}"); do
    phase="$(k get "${kind}" -n velero "${name}" -o jsonpath='{.status.phase}' 2>/dev/null || true)"
    say "${kind} ${name} phase=${phase:-empty}"
    case "${phase}" in
      Completed)
        if [[ "${REQUIRE_CLEAN_BACKUP_RESTORE:-false}" == true ]]; then
          if ! k get "${kind}" -n velero "${name}" -o json \
            | python3 "${root}/.github/scripts/velero-clean-completion.py" >&2; then
            say "${kind} ${name} is Completed but failed the strict clean-status gate" >&2
            velero_details "${kind}" "${name}"
            return 1
          fi
        fi
        return 0
        ;;
      Failed | FailedValidation | PartiallyFailed)
        k describe "${kind}" -n velero "${name}" >&2 || true
        velero_details "${kind}" "${name}"
        return 1
        ;;
      *) ;;
    esac
    sleep 10
  done
  say "${kind} ${name} was not Completed" >&2
  k describe "${kind}" -n velero "${name}" >&2 || true
  velero_details "${kind}" "${name}"
  return 1
}

say "backup-restore ${backup_name} marker ${note}"

if k get deploy minio -n uds-dev-stack >/dev/null 2>&1; then
  say "scale MinIO to 1; fit-runner had set it to 0, and Velero's bucket is there"
  k scale deploy/minio -n uds-dev-stack --replicas=1
  if ! k rollout status deploy/minio -n uds-dev-stack --timeout=180s; then
    k get pods -n uds-dev-stack -o wide >&2 || true
    exit 1
  fi
else
  say "Deployment uds-dev-stack/minio is missing; Velero's default bucket has nowhere to go" >&2
  exit 1
fi

# The dev stack gives Velero and Loki one bucket, and Loki writes its chunks
# under fake/ there. Velero marks a bucket Unavailable when it holds a
# top-level directory it does not own, so keep Velero under its own prefix.
k patch backupstoragelocations.velero.io default -n velero --type merge \
  -p '{"spec":{"objectStorage":{"prefix":"velero"}}}'

bsl_ok=0
for _ in $(seq 1 30); do
  phase="$(k get backupstoragelocations.velero.io default -n velero -o jsonpath='{.status.phase}' 2>/dev/null || true)"
  say "BackupStorageLocation default phase=${phase:-empty}"
  if [[ "${phase}" == "Available" ]]; then
    bsl_ok=1
    break
  fi
  sleep 10
done
if [[ "${bsl_ok}" -ne 1 ]]; then
  k describe backupstoragelocations.velero.io default -n velero 2>/dev/null \
    | "${root}/.github/scripts/redact-then-filter.sh" >&2 || echo "omitted unsanitizable backup location" >&2
  exit 1
fi

say "wait for the Velero node-agent"
if ! k rollout status daemonset/node-agent -n velero --timeout=300s; then
  k describe daemonset/node-agent -n velero 2>/dev/null \
    | "${root}/.github/scripts/redact-then-filter.sh" >&2 || echo "omitted unsanitizable node-agent" >&2
  k describe pods -n velero -l name=node-agent 2>/dev/null \
    | "${root}/.github/scripts/redact-then-filter.sh" >&2 || echo "omitted unsanitizable node-agent" >&2
  exit 1
fi
agent_ok=0
# shellcheck source=.github/scripts/node-agent-ready.sh
source "${root}/.github/scripts/node-agent-ready.sh"
for _ in $(seq 1 30); do
  # Velero 1.18 logs "Starting Controller". Older builds logged the plural.
  # The helper matches both and is what tests/test_node_agent_ready.sh exercises.
  if k logs -n velero -l name=node-agent 2>/dev/null | node_agent_controllers_started; then
    agent_ok=1
    break
  fi
  sleep 5
done
if [[ "${agent_ok}" -ne 1 ]]; then
  say "node-agent did not log Starting controllers; it has not reached the Kubernetes API" >&2
  k logs -n velero -l name=node-agent 2>/dev/null \
    | "${root}/.github/scripts/redact-then-filter.sh" --tail 200 >&2 || echo "omitted unsanitizable node-agent log" >&2
  exit 1
fi
say "node-agent logged Starting controllers"

tak_pod="$(pod_name takserver app.kubernetes.io/name=postgresql,app.kubernetes.io/component=primary takserver-postgresql-0)"
tak_container="$(container_name takserver "${tak_pod}")"
ct_pod="$(pod_name cloudtak app=cloudtak-postgis cloudtak-postgis-0)"
ct_container="$(container_name cloudtak "${ct_pod}")"
say "tak postgres ${tak_pod}/${tak_container}"
say "cloudtak postgres ${ct_pod}/${ct_container}"

write_marker takserver "${tak_pod}" "${tak_container}" postgres cot
write_marker cloudtak "${ct_pod}" "${ct_container}" cloudtak cloudtak
dump_db takserver "${tak_pod}" "${tak_container}" postgres cot "${work}/tak.sql"
dump_db cloudtak "${ct_pod}" "${ct_container}" cloudtak cloudtak "${work}/cloudtak.sql"
store_secret takserver tak-db-dump "${work}/tak.sql"
store_secret cloudtak cloudtak-db-dump "${work}/cloudtak.sql"

cert_dir="$(./tests/extract-certs.sh /tmp/tak-certs-before-restore)"
say "client certificate copied to ${cert_dir} before the backup"

# These exact resources are regenerated by Kubernetes, Istio and the UDS
# Package controller. Preserve their data/spec digests before namespace deletion,
# then require equivalent live readback with the new Package owner after restore.
controller_inventory() {
  local ns
  for ns in takserver cloudtak; do
    k get configmap istio-ca-crl istio-ca-root-cert kube-root-ca.crt -n "${ns}" -o json > "${work}/${ns}-configmaps.json"
  done
  k get package.uds.dev cloudtak -n cloudtak -o json > "${work}/cloudtak-package.json"
  k get virtualservice.networking.istio.io cloudtak-tenant-cloudtak-map -n cloudtak -o json > "${work}/cloudtak-virtualservice.json"
}
controller_policy_spec=
if [[ "${CORE_RESTORE_QUALIFICATION:-false}" == true ]]; then
  controller_inventory
  python3 "${root}/.github/scripts/velero-controller-state.py" snapshot "${work}" > "${work}/controller-baseline.json"
  controller_policy="${restore_name}-policy"
  # Create, never update an existing policy. Immutable data binds this restore to
  # the reviewed exact-name exclusions while leaving the full backup unchanged.
  k create configmap "${controller_policy}" -n velero --from-file=policy="${root}/tests/velero-controller-restore-policy.yaml" --dry-run=client -o json \
    | python3 -c 'import json,sys; v=json.load(sys.stdin); v["immutable"]=True; print(json.dumps(v))' \
    | k create -f -
  controller_policy_spec="  resourcePolicy:
    kind: configmap
    name: ${controller_policy}"
fi

cat <<EOF | k apply -f -
apiVersion: velero.io/v1
kind: Backup
metadata:
  name: ${backup_name}
  namespace: velero
  labels:
    app.kubernetes.io/part-of: tak-backup
spec:
  includedNamespaces:
    - takserver
    - cloudtak
  # Unset, not false: Velero then also records the PVs the claims use, which
  # it needs to re-provision a claim whose data comes from file-system backup.
  snapshotVolumes: false
  ttl: 2h0m0s
EOF

wait_phase backup.velero.io "${backup_name}" 120
say "Backup ${backup_name} Completed"

# Velero skips hostPath PVs in file-system backup (pkg/podvolume/backupper.go,
# isHostPathVolume). k3d's default local-path class makes hostPath PVs; the
# full-core bundle uses class local-path-local, which makes local PVs.
fs_backed=0
k get podvolumebackups.velero.io -n velero -o json > "${work}/pvb.json"

# True when this backup has a Completed PodVolumeBackup for volume "data" of a
# pod in namespace $1.
has_pvb() {
  python3 - "${work}/pvb.json" "${backup_name}" "$1" <<'PY'
import json
import sys

path, backup, namespace = sys.argv[1], sys.argv[2], sys.argv[3]
items = json.load(open(path)).get("items") or []
ok = False
for item in items:
    meta = item.get("metadata") or {}
    names = set()
    for bag in (meta.get("labels") or {}, meta.get("annotations") or {}):
        for key in ("velero.io/backup-name", "velero.io/backup"):
            value = bag.get(key)
            if value:
                names.add(value)
    if backup not in names:
        continue
    spec = item.get("spec") or {}
    pod = spec.get("pod") or {}
    phase = (item.get("status") or {}).get("phase")
    if spec.get("volume") == "data" and pod.get("namespace") == namespace and phase == "Completed":
        ok = True
        break
sys.exit(0 if ok else 1)
PY
}

tak_pv="$(k get pvc data-takserver-postgresql-0 -n takserver -o jsonpath='{.spec.volumeName}')"
tak_pv_hostpath="$(k get pv "${tak_pv}" -o jsonpath='{.spec.hostPath.path}')"
say "takserver Postgres PV ${tak_pv} class=$(k get pv "${tak_pv}" -o jsonpath='{.spec.storageClassName}')"
if [[ -n "${tak_pv_hostpath}" && "${REQUIRE_FS_BACKUP:-false}" == "true" ]]; then
  say "PV ${tak_pv} is hostPath but REQUIRE_FS_BACKUP=true; POSTGRES_STORAGE_CLASS did not reach the install" >&2
  exit 1
elif [[ -n "${tak_pv_hostpath}" ]]; then
  say "SKIP file-system backup check: PV ${tak_pv} is hostPath, which Velero does not back up. Set POSTGRES_STORAGE_CLASS to a non-hostPath class on a new install. The logical dump below still covers the data."
elif ! has_pvb takserver; then
  say "Backup ${backup_name} has no Completed PodVolumeBackup for the takserver data volume" >&2
  k get podvolumebackups.velero.io -n velero >&2 || true
  velero_details backup.velero.io "${backup_name}"
  exit 1
else
  fs_backed=1
  say "Backup ${backup_name} holds the Postgres volume"
fi

# The same check for the CloudTAK PostGIS volume, whose class is
# CLOUDTAK_STORAGE_CLASS.
ct_pv="$(k get pvc data-cloudtak-postgis-0 -n cloudtak -o jsonpath='{.spec.volumeName}')"
ct_pv_hostpath="$(k get pv "${ct_pv}" -o jsonpath='{.spec.hostPath.path}')"
say "CloudTAK PostGIS PV ${ct_pv} class=$(k get pv "${ct_pv}" -o jsonpath='{.spec.storageClassName}')"
if [[ -n "${ct_pv_hostpath}" && "${REQUIRE_FS_BACKUP:-false}" == "true" ]]; then
  say "PV ${ct_pv} is hostPath but REQUIRE_FS_BACKUP=true; CLOUDTAK_STORAGE_CLASS did not reach the install" >&2
  exit 1
elif [[ -n "${ct_pv_hostpath}" ]]; then
  say "SKIP CloudTAK file-system backup check: PV ${ct_pv} is hostPath. Set CLOUDTAK_STORAGE_CLASS to a non-hostPath class on a new install. The logical dump below still covers the data."
elif ! has_pvb cloudtak; then
  say "Backup ${backup_name} has no Completed PodVolumeBackup for the CloudTAK data volume" >&2
  k get podvolumebackups.velero.io -n velero >&2 || true
  velero_details backup.velero.io "${backup_name}"
  exit 1
else
  say "Backup ${backup_name} holds the CloudTAK PostGIS volume"
fi

# Without a volume in the backup, a restored claim would point at the deleted
# volume and stay Pending, so the StatefulSets create fresh claims. With the
# Postgres volume backed up, Velero restores the claims: a PV with reclaim
# policy Delete and no snapshot is provisioned fresh, and the PodVolumeRestore
# fills the Postgres one.
restore_scope="  includeClusterResources: false
  excludedResources:
    - persistentvolumeclaims"
if [[ "${fs_backed}" -eq 1 ]]; then
  restore_scope="  # Unset so the claims' PVs are handled with them."
fi
cat > "${work}/restore.yaml" <<EOF
apiVersion: velero.io/v1
kind: Restore
metadata:
  name: ${restore_name}
  namespace: velero
  labels:
    app.kubernetes.io/part-of: tak-backup
spec:
  backupName: ${backup_name}
${controller_policy_spec}
  includedNamespaces:
    - takserver
    - cloudtak
${restore_scope}
EOF

# Capture whether the chart's upgrade-crds hook ran, which Velero image it
# used, and whether the live Restore CRD exposes spec.resourcePolicy.
velero_restore_crd_diagnostics() {
  k get crd restores.velero.io -o json 2>/dev/null | python3 -B -c '
import hashlib, json, sys
crd = json.load(sys.stdin)
meta = crd.get("metadata") or {}
v1 = next((v for v in (crd.get("spec") or {}).get("versions", []) if v.get("name") == "v1"), {})
schema = (v1.get("schema") or {}).get("openAPIV3Schema") or {}
spec_props = ((schema.get("properties") or {}).get("spec") or {}).get("properties") or {}
managers = sorted({m.get("manager", "") for m in meta.get("managedFields") or [] if m.get("manager")})
summary = {
    "resourceVersion": meta.get("resourceVersion"),
    "creationTimestamp": meta.get("creationTimestamp"),
    "managedBy": (meta.get("labels") or {}).get("app.kubernetes.io/managed-by"),
    "helmRelease": (meta.get("annotations") or {}).get("meta.helm.sh/release-name"),
    "managers": managers,
    "hasResourcePolicy": "resourcePolicy" in spec_props,
    "v1SchemaSha256": hashlib.sha256(json.dumps(schema, sort_keys=True, separators=(",", ":")).encode()).hexdigest(),
}
print("velero_restore_crd=" + json.dumps(summary, sort_keys=True))
' | while IFS= read -r line; do say "${line}"; done || say "velero_restore_crd=unavailable"

  k get deploy velero -n velero -o json 2>/dev/null | python3 -B -c '
import json, sys
dep = json.load(sys.stdin)
spec = (dep.get("spec") or {}).get("template", {}).get("spec") or {}
images = [c.get("image") for c in (spec.get("initContainers") or []) + (spec.get("containers") or [])]
print("velero_deployment_images=" + json.dumps(images))
' | while IFS= read -r line; do say "${line}"; done || say "velero_deployment_images=unavailable"

  k get jobs -n velero -o json 2>/dev/null | python3 -B -c '
import json, sys
items = json.load(sys.stdin).get("items") or []
jobs = []
for item in items:
    meta = item.get("metadata") or {}
    pod_spec = (item.get("spec") or {}).get("template", {}).get("spec") or {}
    containers = pod_spec.get("containers") or []
    status = item.get("status") or {}
    jobs.append({
        "name": meta.get("name"),
        "hook": (meta.get("annotations") or {}).get("helm.sh/hook"),
        "images": [c.get("image") for c in containers],
        "succeeded": status.get("succeeded", 0),
        "failed": status.get("failed", 0),
        "active": status.get("active", 0),
        "completionTime": status.get("completionTime"),
    })
print("velero_jobs=" + json.dumps(jobs, sort_keys=True))
' | while IFS= read -r line; do say "${line}"; done || say "velero_jobs=unavailable"
}

if [[ "${CORE_RESTORE_QUALIFICATION:-false}" == true ]]; then
  velero_restore_crd_diagnostics
fi
# Fail against the actual API schema before deleting application namespaces.
# A new server image alone does not prove that its Restore CRD was upgraded.
k create --dry-run=server --validate=strict -f "${work}/restore.yaml" >/dev/null
say "delete namespaces takserver and cloudtak"
k delete namespace takserver cloudtak --wait=true --timeout=600s
k create -f "${work}/restore.yaml"

# A PodVolumeRestore holds the Restore InProgress until the data is back.
wait_phase restore.velero.io "${restore_name}" "$(( fs_backed == 1 ? 300 : 60 ))"
say "Restore ${restore_name} Completed"

if [[ "${CORE_RESTORE_QUALIFICATION:-false}" == true ]]; then
  controllers_ready=0
  for _ in $(seq 1 60); do
    if controller_inventory 2>/dev/null \
      && python3 "${root}/.github/scripts/velero-controller-state.py" verify "${work}" "${work}/controller-baseline.json" 2>/dev/null; then
      controllers_ready=1
      break
    fi
    sleep 2
  done
  if [[ "${controllers_ready}" -ne 1 ]]; then
    say "controller resource data/spec or current Package ownership did not recover" >&2
    exit 1
  fi
  say "controller resource data/spec and current Package ownership verified"
fi

apps_up=0
for _ in $(seq 1 60); do
  if k get deploy takserver-api -n takserver >/dev/null 2>&1 \
    && k get deploy cloudtak -n cloudtak >/dev/null 2>&1 \
    && k get secret tak-db-dump -n takserver >/dev/null 2>&1 \
    && k get secret cloudtak-db-dump -n cloudtak >/dev/null 2>&1 \
    && k get configmap cert-migration -n takserver >/dev/null 2>&1; then
    apps_up=1
    break
  fi
  sleep 5
done
if [[ "${apps_up}" -ne 1 ]]; then
  say "restored namespaces are missing the API, CloudTAK, a dump Secret, or cert-migration" >&2
  k get deploy,secret,configmap -n takserver >&2 || true
  k get deploy,secret -n cloudtak >&2 || true
  exit 1
fi
say "restored Secrets tak-db-dump and cloudtak-db-dump and ConfigMap cert-migration"

for name in takserver-api takserver-messaging takserver-plugins takserver-config; do
  k scale "deploy/${name}" -n takserver --replicas=0
done
k scale deploy/cloudtak -n cloudtak --replicas=0

# The restored CloudTAK pod can still be running its migrations when it is
# scaled down. If it is still connected when the database is recreated, it
# migrates into the new empty database and the reload then fails with
# 'schema "drizzle" already exists'. Wait until the app pods are gone first.
wait_pods_gone() {
  local ns="$1"
  local pattern="$2"
  local left
  local _
  for _ in $(seq 1 90); do
    left="$(k get pods -n "${ns}" --no-headers -o custom-columns=NAME:.metadata.name 2>/dev/null | grep -E "${pattern}" || true)"
    if [[ -z "${left}" ]]; then
      return 0
    fi
    sleep 2
  done
  say "pods still present in ${ns} after scale-down: ${left}" >&2
  return 1
}
wait_pods_gone cloudtak '^cloudtak-[a-z0-9]{6,10}-[a-z0-9]{5}$'
wait_pods_gone takserver '^takserver-(api|messaging|plugins|config)-'

k wait --for=condition=ready pod -n takserver -l app.kubernetes.io/name=postgresql,app.kubernetes.io/component=primary --timeout=300s
k wait --for=condition=ready pod -n cloudtak -l app=cloudtak-postgis --timeout=300s

tak_pod="$(pod_name takserver app.kubernetes.io/name=postgresql,app.kubernetes.io/component=primary takserver-postgresql-0)"
tak_container="$(container_name takserver "${tak_pod}")"
ct_pod="$(pod_name cloudtak app=cloudtak-postgis cloudtak-postgis-0)"
ct_container="$(container_name cloudtak "${ct_pod}")"

reload_db() {
  local ns="$1"
  local pod="$2"
  local container="$3"
  local user="$4"
  local db="$5"
  local file="$6"
  say "reload ${ns}/${db}"
  in_pod "${ns}" "${pod}" "${container}" \
    psql -h 127.0.0.1 -U "${user}" -d postgres -v ON_ERROR_STOP=1 \
    -c "DROP DATABASE IF EXISTS ${db} WITH (FORCE);" \
    -c "CREATE DATABASE ${db};"
  # shellcheck disable=SC2016
  k exec -i -n "${ns}" "${pod}" -c "${container}" -- sh -c '
    if [ -n "${POSTGRES_PASSWORD:-}" ]; then
      export PGPASSWORD="${POSTGRES_PASSWORD}"
    fi
    exec psql -h 127.0.0.1 -U "$1" -d "$2" -v ON_ERROR_STOP=1
  ' sh "${user}" "${db}" < "${file}"
}

# Load what Velero brought back, the way an operator would, and check it is
# the dump taken before the backup.
# shellcheck source=tests/db-dump-secret.sh
source "${root}/tests/db-dump-secret.sh"
secret_dump_sql takserver tak-db-dump > "${work}/tak-restored.sql"
secret_dump_sql cloudtak cloudtak-db-dump > "${work}/cloudtak-restored.sql"
for pair in tak cloudtak; do
  if ! cmp -s "${work}/${pair}.sql" "${work}/${pair}-restored.sql"; then
    say "restored ${pair} dump Secret does not match the dump taken before the backup" >&2
    exit 1
  fi
done
say "restored dump Secrets match the dumps taken before the backup"

reload_db takserver "${tak_pod}" "${tak_container}" postgres cot "${work}/tak-restored.sql"
reload_db cloudtak "${ct_pod}" "${ct_container}" cloudtak cloudtak "${work}/cloudtak-restored.sql"

tak_note="$(read_marker takserver "${tak_pod}" "${tak_container}" postgres cot | tr -d '[:space:]')"
ct_note="$(read_marker cloudtak "${ct_pod}" "${ct_container}" cloudtak cloudtak | tr -d '[:space:]')"
say "marker takserver ${tak_note}"
say "marker cloudtak ${ct_note}"
if [[ "${tak_note}" != "${note}" || "${ct_note}" != "${note}" ]]; then
  say "marker read back does not match ${note}" >&2
  exit 1
fi
say "marker ${note} read back from both databases"

# Start order follows the wait-deps init containers: messaging waits for
# config, the API for messaging, and plugins for config, messaging, and the API.
for name in takserver-config takserver-messaging takserver-api takserver-plugins; do
  k scale "deploy/${name}" -n takserver --replicas=1
  k rollout status "deploy/${name}" -n takserver --timeout=600s
done
k scale deploy/cloudtak -n cloudtak --replicas=1
k rollout status deploy/cloudtak -n cloudtak --timeout=600s

say "api-smoke with the client certificate issued before the backup"
# shellcheck source=.github/scripts/checked-pipe.sh
source "${root}/.github/scripts/checked-pipe.sh"
checked_pipe "${log}" "${root}/.github/scripts/redact-then-filter.sh" \
  env TAK_CLIENT_CERT="${cert_dir}/admin.pem" TAK_CLIENT_KEY="${cert_dir}/admin.key" \
  ./tests/api-smoke.sh || true
say "api-smoke exit ${CHECKED_SMOKE_RC} filter ${CHECKED_FILTER_RC} tee ${CHECKED_TEE_RC}"
if [[ "${CHECKED_FILTER_RC}" -ne 0 || "${CHECKED_TEE_RC}" -ne 0 ]]; then
  say "api-smoke output omitted: unsanitizable"
  exit 1
fi
if [[ "${CHECKED_SMOKE_RC}" -ne 0 ]]; then
  exit "${CHECKED_SMOKE_RC}"
fi

say "backup-restore passed"
