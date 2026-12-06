#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
#
# deploy_package in atak/ci/e2e.sh repeats a Zarf package deploy only when the
# package could not be loaded (a transient registry failure before anything is
# applied to the cluster). Any other failure must be final. A stub `uds` stands
# in for the CLI; nothing here needs a cluster, a registry or the network.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT

sed -n '/^# retry-begin$/,/^# retry-end$/p' "${root}/atak/ci/e2e.sh" >"${work}/function.sh"
if ! grep -q '^deploy_package()' "${work}/function.sh"; then
  echo "FAIL: deploy_package is not between the retry markers of atak/ci/e2e.sh" >&2
  exit 1
fi

mkdir "${work}/bin"
cat >"${work}/bin/uds" <<'STUB'
#!/usr/bin/env bash
# Fails the first STUB_FAILS calls with STUB_MESSAGE, then succeeds. Counts calls.
count_file="${STUB_DIR}/count"
calls=$(($(cat "${count_file}" 2>/dev/null || echo 0) + 1))
echo "${calls}" >"${count_file}"
echo "args: $*" >>"${STUB_DIR}/args"
if ((calls <= STUB_FAILS)); then
  echo "${STUB_MESSAGE}"
  exit 1
fi
echo "deployed"
STUB
chmod +x "${work}/bin/uds"

failures=0
# run_case NAME FAILS MESSAGE WANT_STATUS WANT_CALLS
run_case() {
  local name="$1" fails="$2" message="$3" want_status="$4" want_calls="$5" status calls
  rm -f "${work}/count" "${work}/args"
  set +e
  (
    export STUB_DIR="${work}" STUB_FAILS="${fails}" STUB_MESSAGE="${message}"
    export PATH="${work}/bin:${PATH}" DEPLOY_RETRY_SECONDS=0
    # shellcheck source=/dev/null
    source "${work}/function.sh"
    deploy_package oci://example/package:1 --set-values global.domain=uds.dev --confirm
  ) >"${work}/out" 2>&1
  status=$?
  set -e
  calls="$(cat "${work}/count" 2>/dev/null || echo 0)"
  if [[ "${status}" == "${want_status}" && "${calls}" == "${want_calls}" ]]; then
    echo "PASS: ${name} (status ${status}, ${calls} call(s))"
  else
    echo "FAIL: ${name}: status ${status} (want ${want_status}), ${calls} call(s) (want ${want_calls})" >&2
    sed 's/^/  | /' "${work}/out" >&2
    failures=$((failures + 1))
  fi
}

load='ERR unable to load package: failed to copy content: connection reset by peer'
run_case "succeeds at once" 0 "" 0 1
run_case "recovers after two load failures" 2 "${load}" 0 3
run_case "gives up after three load failures" 3 "${load}" 1 3
run_case "a failure during the deploy is not repeated" 1 "ERR helm install failed: timed out waiting for the condition" 1 1
run_case "an unrelated failure is not repeated" 1 "ERR cluster unreachable" 1 1

# The package and its flags reach the CLI unchanged, on every attempt.
run_case "recovers after one load failure" 1 "${load}" 0 2
want='args: zarf package deploy oci://example/package:1 --set-values global.domain=uds.dev --confirm'
if [[ "$(grep -c -F -x -- "${want}" "${work}/args")" == 2 ]]; then
  echo "PASS: arguments are passed through on every attempt"
else
  echo "FAIL: arguments were altered or missing" >&2
  sed 's/^/  | /' "${work}/args" >&2
  failures=$((failures + 1))
fi

if ((failures > 0)); then
  echo "${failures} case(s) failed" >&2
  exit 1
fi
echo "all cases passed"
