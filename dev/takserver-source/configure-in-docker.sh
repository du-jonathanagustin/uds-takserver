#!/bin/bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Seed TAK's writable configuration from the chart's read-only Secret.
set -euo pipefail

readonly MOUNTED_CONFIG=/opt/tak/CoreConfig.xml
readonly WRITABLE_CONFIG=/opt/tak/conf/CoreConfig.xml

if [[ "$#" -gt 0 && "$1" == init && -r "${MOUNTED_CONFIG}" ]]; then
  install -m 0660 "${MOUNTED_CONFIG}" "${WRITABLE_CONFIG}"
fi
exec /opt/tak/configureInDocker.upstream.sh "$@"
