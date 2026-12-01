# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Five of the six TAK images run on a base with no shell.

They carry BusyBox for their start scripts and probes and nothing from the
-dev base: no curl, openssl, ncat or package manager. takserver-config keeps
the -dev base, because the init containers and Jobs run from it. See ADR 0028.
"""

import shutil
import socket
import subprocess
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCKER = ROOT / ".github" / "container-and-chart" / "docker"
PORT_OPEN = DOCKER / "port-open.sh"
SERVICES = ("takserver-messaging", "takserver-api", "takserver-plugins")


class ServiceImageBuildTests(unittest.TestCase):
    def setUp(self):
        self.dockerfile = (DOCKER / "Dockerfile").read_text(encoding="utf-8")

    def test_the_three_services_build_on_the_bare_runtime(self):
        for name in SERVICES:
            self.assertIn(f"FROM service-base AS {name}\n", self.dockerfile)
        self.assertIn("FROM ${SERVICE_RUNTIME_IMAGE} AS service-base\n", self.dockerfile)
        self.assertRegex(self.dockerfile,
                         r"(?m)^ARG SERVICE_RUNTIME_IMAGE=dhi\.io/eclipse-temurin:17-debian13@sha256:[0-9a-f]{64}$")

    def test_database_setup_and_ignite_build_on_it_too(self):
        for name in ("takserver-database-setup", "takserver-ignite"):
            self.assertIn(f"FROM ${{SERVICE_RUNTIME_IMAGE}} AS {name}\n", self.dockerfile)
            stage = self.dockerfile.split(f"FROM ${{SERVICE_RUNTIME_IMAGE}} AS {name}\n", 1)[1].split("\nFROM ", 1)[0]
            self.assertNotIn("apt-get", stage.replace("for absent in curl openssl ncat apt apt-get dpkg", ""))
            self.assertIn("for absent in curl openssl ncat apt apt-get dpkg", stage)

    def test_ignite_gets_bash_because_its_launcher_needs_it(self):
        stage = self.dockerfile.split("FROM ${RUNTIME_IMAGE} AS ignite-tools", 1)[1].split("\nFROM ", 1)[0]
        self.assertIn('"bash libtinfo6"', stage)
        final = self.dockerfile.split("FROM ${SERVICE_RUNTIME_IMAGE} AS takserver-ignite\n", 1)[1].split("\nFROM ", 1)[0]
        self.assertIn("bash -n ./bin/ignite.sh", final)
        self.assertIn("checkJava", final)

    def test_the_schema_script_is_rewritten_and_each_rewrite_is_checked(self):
        stage = self.dockerfile.split("FROM ${SERVICE_RUNTIME_IMAGE} AS takserver-database-setup\n", 1)[1].split("\nFROM ", 1)[0]
        for needle in ("1s|^#!/bin/bash$|#!/bin/sh|", "port-open 3 ${POSTGRES_HOST} ${POSTGRES_PORT}",
                       "busybox wget -q -T 5 -O /dev/null http://localhost:15021/healthz/ready",
                       "! grep -qw -e curl -e nc -e bash /generic-cluster-database-configuration.sh"):
            self.assertIn(needle, stage)

    def test_the_images_that_run_curl_and_openssl_keep_the_dev_base(self):
        self.assertIn("FROM cluster-base AS takserver-config\n", self.dockerfile)
        self.assertIn("FROM ${RUNTIME_IMAGE} AS cluster-base\n", self.dockerfile)

    def test_the_build_refuses_the_packages_the_services_do_not_run(self):
        stage = self.dockerfile.split("FROM ${SERVICE_RUNTIME_IMAGE} AS service-base", 1)[1].split("\nFROM ", 1)[0]
        self.assertIn("for absent in curl openssl ncat apt apt-get dpkg bash; do", stage)
        self.assertNotIn("apt-get install", stage)

    def test_the_services_get_the_library_netty_tls_is_linked_against(self):
        # On arm64 the bare runtime has no libgcc_s.so.1, and messaging stopped
        # at start with UnsatisfiedLinkError from netty-tcnative.
        tools = self.dockerfile.split("FROM ${RUNTIME_IMAGE} AS service-tools", 1)[1].split("\nFROM ", 1)[0]
        self.assertIn('/tmp/port-open.sh "libgcc-s1"', tools)
        base = self.dockerfile.split("FROM ${SERVICE_RUNTIME_IMAGE} AS service-base", 1)[1].split("\nFROM ", 1)[0]
        self.assertIn("ls /usr/lib/*-linux-gnu/libgcc_s.so.1", base)

    def test_the_probes_use_port_open_in_these_images_only(self):
        stage = self.dockerfile.split("FROM cluster-base AS service-files", 1)[1].split("\nFROM ", 1)[0]
        self.assertIn("/service-root/api-readiness.sh", stage)
        self.assertIn("/service-root/messaging-readiness.sh", stage)
        # The copy in the repository, which takserver-config ships, is unchanged.
        self.assertIn("nc -z -w 3", (DOCKER / "api-readiness.sh").read_text(encoding="utf-8"))

    def test_the_build_context_carries_the_two_scripts(self):
        ignore = (DOCKER / ".dockerignore").read_text(encoding="utf-8")
        for name in ("service-tools.sh", "port-open.sh"):
            self.assertIn(f"!{name}\n", ignore)
            self.assertTrue((DOCKER / name).is_file())

    def test_busybox_is_named_where_licenses_are_recorded(self):
        self.assertIn("GPL-2.0-only", (DOCKER / "NOTICE.md").read_text(encoding="utf-8"))
        self.assertIn("| BusyBox,", (ROOT / "docs" / "licensing.md").read_text(encoding="utf-8"))


def busybox_nc_runs_a_program():
    busybox = shutil.which("busybox")
    if not busybox:
        return False
    usage = subprocess.run([busybox, "nc", "--help"], capture_output=True, text=True, check=False)
    return "-e PROG" in usage.stderr + usage.stdout


@unittest.skipUnless(busybox_nc_runs_a_program(), "needs a busybox whose nc has -e")
class PortOpenTests(unittest.TestCase):
    def check(self, port, seconds=2):
        started = time.monotonic()
        result = subprocess.run(["sh", str(PORT_OPEN), str(seconds), "127.0.0.1", str(port)],
                                capture_output=True, text=True, check=False, timeout=20)
        return result.returncode, time.monotonic() - started, result.stdout + result.stderr

    def test_a_listener_that_never_speaks_or_closes_is_open_at_once(self):
        # PostgreSQL waits for the client to speak first. A check that waits
        # for the server to close would hang until the probe timed out.
        with socket.socket() as server:
            server.bind(("127.0.0.1", 0))
            server.listen(1)
            code, took, output = self.check(server.getsockname()[1])
        self.assertEqual((code, output), (0, ""))
        self.assertLess(took, 1.5)

    def test_a_closed_port_is_closed(self):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        code, _, output = self.check(port)
        self.assertEqual((code, output), (1, ""))

    def test_wrong_arguments_are_refused(self):
        result = subprocess.run(["sh", str(PORT_OPEN), "127.0.0.1", "80"], capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 2)
        self.assertIn("usage: port-open SECONDS HOST PORT", result.stderr)


if __name__ == "__main__":
    unittest.main()
