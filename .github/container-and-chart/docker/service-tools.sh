#!/bin/sh
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Usage: service-tools.sh <runtime root> <staging root> <port-open.sh> [packages [applets]]
#
# The api, messaging and plugins images run on a base that has no shell and
# no package manager. Their start scripts and probes need a shell and a few
# small commands. This puts one static BusyBox binary, a link for each of
# those commands and the probes' port check into the staging root, which the
# image build copies onto the base. It runs in a build stage that has apt.
# The runtime root is the base image, mounted read-only, and is only read.
set -eu
#
# packages: Debian packages to unpack as well, for an image that needs more
# than BusyBox (Ignite's launcher is written for bash). The files of each, as
# installed in this build stage, are copied and recorded like BusyBox. A
# package the base already records is left alone. Dependencies are not
# followed: name what is needed.
# applets: more BusyBox commands to link for that image.
runtime="$1"; staging="$2"; port_open="$3"; packages="${4:-}"; more_applets="${5:-}"

# The commands the start scripts, the probes and the tests run in these
# containers. A link is what lets a probe or `kubectl exec` run one directly.
# Inside BusyBox's own shell every applet is a builtin and runs without a
# link, ahead of anything on PATH. That is why the port check is not called
# nc: a script's `nc` would reach BusyBox's applet, not a file of that name.
applets="sh cat grep sleep touch rm ls ps sed awk head tail mkdir chmod cp mv env id date sha256sum ${more_applets}"

echo "== the runtime base"
for path in bin usr/bin usr/local/bin var/lib/dpkg/status var/lib/dpkg/status.d; do
    if [ -L "${runtime}/${path}" ]; then echo "${path} -> $(readlink "${runtime}/${path}")"
    elif [ -d "${runtime}/${path}" ]; then echo "${path}: directory, $(find "${runtime}/${path}" -mindepth 1 -maxdepth 1 | wc -l) entries"
    elif [ -e "${runtime}/${path}" ]; then echo "${path}: file"
    else echo "${path}: absent"
    fi
done
for name in sh bash busybox java keytool nc; do
    for dir in bin usr/bin usr/local/bin; do
        if [ -e "${runtime}/${dir}/${name}" ]; then echo "has /${dir}/${name}"; fi
    done
done

apt-get update > /dev/null
DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends busybox-static > /dev/null
busybox="$(command -v busybox)"
echo "== busybox-static $(dpkg-query -W -f '${Version}' busybox-static)"

# A merged /usr has /bin as a link to usr/bin. Follow what the base has, so
# the copy never replaces a link with a directory or the other way round.
if [ -L "${runtime}/bin" ] || [ ! -e "${runtime}/bin" ]; then bindir=usr/bin; else bindir=bin; fi
mkdir -p "${staging}/${bindir}"
if [ ! -e "${runtime}/bin" ] && [ ! -L "${runtime}/bin" ]; then ln -s usr/bin "${staging}/bin"; fi
install -m 0755 "${busybox}" "${staging}/${bindir}/busybox"
for applet in ${applets} nc timeout true; do
    "${busybox}" --list | grep -qx "${applet}" || { echo "busybox has no ${applet} applet" >&2; exit 1; }
done
for applet in ${applets}; do
    if [ -e "${runtime}/bin/${applet}" ] || [ -e "${runtime}/usr/bin/${applet}" ]; then
        echo "kept the base image's ${applet}"
        continue
    fi
    ln -s busybox "${staging}/${bindir}/${applet}"
done
install -m 0755 "${port_open}" "${staging}/${bindir}/port-open"

# The record image scanners read, so the image is scanned for what it holds.
mkdir -p "${staging}/var/lib/dpkg/status.d"
dpkg-query -s busybox-static > "${staging}/var/lib/dpkg/status.d/busybox-static"
added="busybox-static"

if [ -n "${packages}" ]; then
    for package in ${packages}; do
        if [ -e "${runtime}/var/lib/dpkg/status.d/${package}" ] ||
            grep -qsx "Package: ${package}" "${runtime}/var/lib/dpkg/status"; then
            echo "kept the base image's ${package}"
            continue
        fi
        # Take the package as this stage has it installed. The -dev base
        # carries its own builds of some packages, and those cannot be
        # downloaded again as package files.
        if ! dpkg-query -W -f '${db:Status-Abbrev}' "${package}" 2> /dev/null | grep -q '^ii'; then
            DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "${package}" > /dev/null
        fi
        dpkg -L "${package}" | while IFS= read -r file; do
            if [ -d "${file}" ] && [ ! -L "${file}" ]; then continue; fi
            if [ ! -e "${file}" ] && [ ! -L "${file}" ]; then continue; fi
            # dpkg may list /bin/x where /bin is a link to usr/bin. Copy to
            # the real directory, so the staging tree never has a directory
            # where the base has a link.
            target="$(readlink -f "$(dirname "${file}")")"
            mkdir -p "${staging}${target}"
            cp -a "${file}" "${staging}${target}/"
        done
        dpkg-query -s "${package}" > "${staging}/var/lib/dpkg/status.d/${package}"
        echo "== ${package} $(dpkg-query -W -f '${Version}' "${package}")"
        added="${added} ${package}"
    done
fi

if [ -f "${runtime}/var/lib/dpkg/status" ]; then
    {
        cat "${runtime}/var/lib/dpkg/status"
        for package in ${added}; do echo; cat "${staging}/var/lib/dpkg/status.d/${package}"; done
        echo
    } > "${staging}/var/lib/dpkg/status"
fi
