#!/bin/sh
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Usage: port-open SECONDS HOST PORT
#
# Exits 0 if HOST accepts a TCP connection on PORT within SECONDS, 1 if not.
# The readiness probes of the api and messaging images use it where the other
# images use `nc -z -w SECONDS HOST PORT`. Those two images carry BusyBox, and
# BusyBox's nc has no -z: without it nc stays connected until the other side
# closes, which PostgreSQL never does.
#
# With -e, BusyBox's nc runs a program once the connection is made and exits
# with that program's status, so `true` makes a connection exit 0. A refused
# connection, or one that does not complete in time, exits 1.
if [ "$#" -ne 3 ]; then
    echo "usage: port-open SECONDS HOST PORT" >&2
    exit 2
fi
exec busybox nc -w "$1" "$2" "$3" -e busybox true < /dev/null > /dev/null 2>&1
