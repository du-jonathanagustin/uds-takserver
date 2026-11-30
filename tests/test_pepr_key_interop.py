# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Static checks on the config image to Pepr controller key check."""

import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


class PeprKeyInteropTests(unittest.TestCase):
    def setUp(self):
        self.script = read("tests/pepr-key-interop.sh")

    def test_it_runs_the_images_normalization_not_a_copy_of_it(self):
        self.assertIn('PUBLISH_CERT_SOURCE_ONLY=1 . "${script}"', self.script)
        self.assertIn("normalize_generated_private_keys files", self.script)
        self.assertIn("normalize_generated_private_keys()", read(".github/container-and-chart/docker/publish-cert-configmap.sh"))

    def test_a_pull_request_runs_its_own_normalization_script(self):
        # Mounted from the checkout by default, and proved by its digest.
        self.assertIn('script_source="${PEPR_KEY_INTEROP_SCRIPT:-checkout}"', self.script)
        self.assertIn("publish-cert-configmap.sh:/candidate/publish-cert-configmap.sh:ro", self.script)
        self.assertIn('echo "the config image did not run the checkout\'s normalization script" >&2', self.script)
        workflow = read(".github/workflows/pepr-key-interop.yaml")
        self.assertEqual(workflow.count("run: ./tests/pepr-key-interop.sh"), 2)
        self.assertIn("PEPR_KEY_INTEROP_SCRIPT: image", workflow)

    def test_it_loads_the_key_with_the_operators_code_in_the_controller_image(self):
        self.assertIn('import { issue, loadCa } from "${root}/pepr/capabilities/takclient-pki";', self.script)
        self.assertIn('docker run --rm --entrypoint node', self.script)
        self.assertIn('controller_image="${2:-ghcr.io/defenseunicorns/pepr/controller:v${pepr_version}}"', self.script)

    def test_the_controller_version_follows_the_pinned_pepr(self):
        self.assertIn('json.load(open(sys.argv[1]))["dependencies"]["pepr"]', self.script)

    def test_it_has_two_controls(self):
        self.assertIn('echo "the controller loaded the key with a wrong passphrase" >&2', self.script)
        self.assertIn("-traditional -des3", self.script)
        self.assertIn('grep -q "unsupported" <<<"${legacy}"', self.script)

    def test_the_passphrase_is_not_a_fixed_string(self):
        self.assertIn('ca_pass="interop-$(openssl rand -hex 8)"', self.script)

    def test_the_workflow_runs_on_the_files_that_can_change_either_end(self):
        workflow = read(".github/workflows/pepr-key-interop.yaml")
        for path in (
            ".github/container-and-chart/docker/publish-cert-configmap.sh",
            "pepr/capabilities/takclient-pki.ts",
            "pepr/package.json",
        ):
            with self.subTest(path=path):
                self.assertIn(f"      - {path}\n", workflow)
        self.assertIn("schedule:", workflow)
        self.assertIn("./tests/pepr-key-interop.sh", workflow)


if __name__ == "__main__":
    unittest.main()
