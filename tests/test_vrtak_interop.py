# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Static checks on the VR-TAK interoperability test (tests/vrtak)."""

import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
VRTAK = ROOT / "tests" / "vrtak"


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


class ProbeTests(unittest.TestCase):
    def setUp(self):
        self.probe = read("tests/vrtak/vrtak-probe.cpp")

    def test_it_makes_the_calls_vr_tak_makes(self):
        # UVH_COTManager::Initialize and UVH_COTConnectionInfo::CreateConnection_Stream.
        for call in (
            "addCoTMessageListener",
            "addContactPresenceListener",
            "addInterfaceStatusListener",
            "addCoTSendFailureListener",
            "setEnableAddressReuse(false)",
            "CoTMessageType types[] = {SITUATIONAL_AWARENESS, CHAT};",
        ):
            with self.subTest(call=call):
                self.assertIn(call, self.probe)
        # Both PKCS#12 files whole, both passwords, and an empty user name and password.
        self.assertIn(
            "cert.data(), cert.size(), ca.data(), ca.size(),\n"
            "                                                       certPass, caPass, \"\", \"\", &result);",
            self.probe,
        )

    def test_success_needs_the_interface_up_and_the_expected_marker(self):
        self.assertIn(
            "bool ok = up && !failed && (expectUid.empty() || gotExpected) && (sendUid.empty() || sent);", self.probe
        )
        self.assertIn("_exit(ok ? 0 : 1);", self.probe)


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.script = read("tests/vrtak/vrtak-import.py")

    def test_it_uses_the_commands_vr_tak_runs(self):
        for arguments in ('"-nodes", "-nocerts"', '"-clcerts", "-nokeys"', '"-cacerts", "-nokeys"'):
            with self.subTest(arguments=arguments):
                self.assertIn(arguments, self.script)

    def test_an_empty_pem_file_fails(self):
        self.assertIn("if done.returncode != 0 or not (directory / output).read_text().strip():", self.script)

    def test_only_the_last_path_element_of_a_location_is_used(self):
        self.assertEqual(self.script.count('.split("/")[-1]'), 2)


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.script = read("tests/vrtak/build.sh")

    def test_cloned_sources_are_checked_against_a_pinned_commit(self):
        for name in ("openssl", "ngtcp2"):
            with self.subTest(name=name):
                self.assertRegex(self.script, rf"{name}_commit=[0-9a-f]{{40}}\n")
        self.assertIn('[[ "$(git -C "$1" rev-parse HEAD)" == "$4" ]] || {', self.script)

    def test_the_versions_are_the_ones_takthirdparty_names(self):
        self.assertIn("openssl_tag=openssl-3.0.14-quic1", self.script)
        self.assertIn("ngtcp2_tag=v1.6.0", self.script)

    def test_the_library_comes_from_the_submodule_and_is_built_from_a_copy(self):
        self.assertIn('commo_src="${root}/upstream/atak-civ/commoncommo/core"', self.script)
        self.assertIn('cp -r "${commo_src}" "${work}/core"', self.script)


class RunTests(unittest.TestCase):
    def test_the_standalone_run_has_three_controls_that_must_fail(self):
        script = read("tests/vrtak/run.sh")
        self.assertEqual(len(re.findall(r"^expect_failure ", script, flags=re.M)), 3)
        self.assertIn('echo "vrtak: ${label} connected, and must not" >&2', script)
        # The package comes from the operator's own exporter.
        self.assertIn('npx tsx "${here}/make-package.ts"', script)
        self.assertIn("../../pepr/capabilities/takclient-pki", read("tests/vrtak/make-package.ts"))

    def test_the_cluster_run_uses_issued_packages_and_the_host_and_port_in_them(self):
        script = read("tests/vrtak/cluster.sh")
        self.assertIn("kind: TakClient", script)
        self.assertIn("jsonpath={.data.package\\.zip}", script)
        self.assertIn('[[ "${host}" == "${stream_host}" && "${port}" == 8089 && "${protocol}" == ssl ]]', script)
        self.assertIn("port-forward svc/passthrough-ingressgateway 8089:8089", script)
        self.assertIn('vr=("${host}" "${port}" "${protocol}"', script)

    def test_ci_runs_both(self):
        self.assertIn("./tests/vrtak/run.sh", read(".github/workflows/api-suite-standalone.yaml"))
        workflow = read(".github/workflows/test.yaml")
        step = workflow.split("- name: VR-TAK client library against the deployed package", 1)[1].split("\n      - name:", 1)[0]
        self.assertIn("steps.install-execution.outcome == 'success'", step)
        self.assertIn("uds run test:vrtak", step)
        task = read("tasks/test.yaml").split("- name: vrtak\n", 1)[1].split("\n  - name:", 1)[0]
        self.assertIn("./tests/vrtak/cluster.sh", task)


class TruststoreTests(unittest.TestCase):
    def test_the_truststore_has_no_local_key_id(self):
        source = read("pepr/capabilities/takclient-pki.ts")
        trust = source.split("export function trustP12", 1)[1].split("\n}\n", 1)[0]
        self.assertIn("generateLocalKeyId: false", trust)


if __name__ == "__main__":
    unittest.main()
