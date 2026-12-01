# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Static checks on the Federation Hub Zarf package (fedhub/)."""

import pathlib
import re
import unittest

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


class PackageTests(unittest.TestCase):
    def setUp(self):
        self.package = yaml.safe_load(read("fedhub/zarf.yaml"))
        self.component = self.package["components"][0]
        self.chart = self.component["charts"][0]

    def test_it_is_its_own_package(self):
        self.assertEqual(self.package["metadata"]["name"], "federation-hub")
        # Neither the takserver package nor a bundle carries the hub's chart or image.
        for path in ("zarf.yaml", "bundle/uds-bundle.yaml", "bundle/full/uds-bundle.yaml"):
            with self.subTest(path=path):
                text = read(path)
                self.assertNotIn("charts/federation-hub", text)
                self.assertNotIn("takserver-federation-hub", text)
                self.assertNotIn("fedhub/", text)

    def test_it_packages_the_chart_at_its_version(self):
        chart = yaml.safe_load(read("charts/federation-hub/Chart.yaml"))
        self.assertEqual(self.chart["localPath"], "../charts/federation-hub")
        self.assertEqual(self.chart["version"], chart["version"])
        self.assertEqual(self.chart["namespace"], "federation-hub")

    def test_the_image_is_the_one_the_chart_runs(self):
        values = yaml.safe_load(read("charts/federation-hub/values.yaml"))
        self.assertEqual(self.component["images"], [f'{values["image"]["repository"]}:{values["image"]["tag"]}'])

    def test_the_domain_and_any_chart_value_reach_the_chart(self):
        self.assertEqual(
            self.chart["values"],
            [
                {"sourcePath": ".global.domain", "targetPath": ".domain"},
                {"sourcePath": ".chartOverrides.federation-hub", "targetPath": "."},
            ],
        )
        defaults = yaml.safe_load(read("fedhub/values.yaml"))
        self.assertEqual(defaults["global"]["domain"], "###ZARF_VAR_DOMAIN###")
        self.assertEqual(defaults["chartOverrides"], {"federation-hub": {}})
        self.assertEqual([v["name"] for v in self.package["variables"]], ["DOMAIN"])

    def test_deploy_does_not_wait_for_a_pod_that_needs_the_operators_secrets(self):
        # Zarf adds its pull secret only to a namespace it creates, so the
        # Secrets come after the deploy and the pod cannot be Ready during it.
        self.assertIs(self.chart["noWait"], True)
        self.assertNotIn("healthChecks", self.component)


class DeployTestTests(unittest.TestCase):
    def setUp(self):
        self.script = read("fedhub/ci/deploy-test.sh")

    def test_it_deploys_before_it_creates_the_secrets(self):
        deploy = self.script.index('uds zarf package deploy "${package}"')
        secret = self.script.index("create secret generic federation-hub-certs")
        self.assertLess(deploy, secret)
        self.assertIn('get secret private-registry -o name', self.script[deploy:secret])
        self.assertNotIn("create namespace", self.script)

    def test_it_reads_the_admin_api_with_and_without_a_certificate(self):
        self.assertIn("https://localhost:19100/api/getBrokerConfig", self.script)
        self.assertIn('echo "the admin API answered a client with no certificate" >&2', self.script)

    def test_the_password_is_not_a_fixed_string(self):
        self.assertRegex(self.script, r'password="deploy-test-\$\(openssl rand -hex 8\)"')

    def test_ci_runs_it_after_zarf_init(self):
        workflow = read(".github/workflows/fedhub-image.yaml")
        step = workflow.split("- name: Create and deploy the Federation Hub package", 1)[1].split("\n      - name:", 1)[0]
        self.assertLess(step.index("uds zarf init"), step.index("./fedhub/ci/deploy-test.sh"))
        self.assertIn("uds zarf package create fedhub", step)
        paths = workflow.split("pull_request:", 1)[1].split("push:", 1)[0]
        self.assertIn("- fedhub/**", re.sub(r"[ \t]+", " ", paths))


if __name__ == "__main__":
    unittest.main()
