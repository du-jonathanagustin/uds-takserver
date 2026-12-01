# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The Federation Hub chart, rendered with Helm.

Every listener requires a client certificate and the hub reads the chain the
client presents, so nothing may terminate TLS in front of it. The keystore
password must not reach a ConfigMap, and bad values must fail the render.
"""

from pathlib import Path
import shutil
import subprocess
import unittest

import yaml


ROOT = Path(__file__).resolve().parents[1]
CHART = ROOT / "charts" / "federation-hub"


def render(values=None):
    result = subprocess.run(
        ["helm", "template", "fh", str(CHART), "-n", "federation-hub", "-f", "-"],
        input=yaml.safe_dump(values or {}), capture_output=True, text=True, timeout=120,
    )
    if result.returncode:
        raise RuntimeError(result.stderr)
    return {(d["kind"], d["metadata"]["name"]): d for d in yaml.safe_load_all(result.stdout) if d}


@unittest.skipUnless(shutil.which("helm"), "helm CLI is not installed")
class FedhubChartTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.docs = render()
        cls.package = cls.docs[("Package", "federation-hub")]
        cls.deployment = cls.docs[("Deployment", "federation-hub")]
        cls.pod = cls.deployment["spec"]["template"]["spec"]

    def test_every_exposed_listener_goes_through_the_passthrough_gateway(self):
        expose = self.package["spec"]["network"]["expose"]
        self.assertEqual([(e["host"], e["port"]) for e in expose], [("fedhub", 9102), ("fedhub-admin", 9100)])
        for entry in expose:
            with self.subTest(port=entry["port"]):
                self.assertEqual(entry["gateway"], "passthrough")
                self.assertEqual(entry["selector"], {"app": "federation-hub"})

    def test_the_deprecated_v1_listener_is_off_until_asked_for(self):
        ports = [p["port"] for p in self.docs[("Service", "federation-hub")]["spec"]["ports"]]
        self.assertEqual(ports, [9100, 9102])
        docs = render({"federation": {"v1Enabled": True}})
        self.assertIn(9101, [p["port"] for p in docs[("Service", "federation-hub")]["spec"]["ports"]])
        self.assertIn(9101, [e["port"] for e in docs[("Package", "federation-hub")]["spec"]["network"]["expose"]])
        broker = yaml.safe_load(docs[("ConfigMap", "federation-hub-config")]["data"]["federation-hub-broker.yml"])
        self.assertIs(broker["v1Enabled"], True)

    def test_the_admin_listener_can_stay_inside_the_cluster(self):
        docs = render({"admin": {"expose": False}})
        expose = docs[("Package", "federation-hub")]["spec"]["network"]["expose"]
        self.assertEqual([e["port"] for e in expose], [9102])

    def test_there_is_no_egress_until_a_remote_hub_is_named(self):
        self.assertNotIn("allow", self.package["spec"]["network"])
        docs = render({"remoteHubs": [{"host": "hub.example.com", "port": 9102}]})
        allow = docs[("Package", "federation-hub")]["spec"]["network"]["allow"]
        self.assertEqual(len(allow), 1)
        self.assertEqual(
            {k: allow[0][k] for k in ("direction", "remoteHost", "port", "serviceAccount")},
            {"direction": "Egress", "remoteHost": "hub.example.com", "port": 9102, "serviceAccount": "federation-hub"},
        )

    def test_the_keystore_password_never_reaches_the_configmap(self):
        data = self.docs[("ConfigMap", "federation-hub-config")]["data"]
        for name, text in data.items():
            with self.subTest(file=name):
                config = yaml.safe_load(text)
                self.assertEqual(config["keystorePassword"], "${FEDHUB_KEYSTORE_PASS}")
                self.assertEqual(config["truststorePassword"], "${FEDHUB_KEYSTORE_PASS}")
        init = self.pod["initContainers"][0]
        env = {e["name"]: e for e in init["env"]}
        self.assertEqual(env["FEDHUB_KEYSTORE_PASS"]["valueFrom"]["secretKeyRef"],
                         {"name": "federation-hub-keystore", "key": "password"})
        volumes = {v["name"]: v for v in self.pod["volumes"]}
        self.assertEqual(volumes["config"]["emptyDir"]["medium"], "Memory")

    def test_the_broker_config_uses_the_names_the_hub_reads(self):
        broker = yaml.safe_load(self.docs[("ConfigMap", "federation-hub-config")]["data"]["federation-hub-broker.yml"])
        source = ROOT / ("upstream/takserver/src/federation-common/src/main/java/"
                         "tak/server/federation/hub/broker/FederationHubServerConfig.java")
        if not source.is_file():
            self.skipTest("the upstream/takserver submodule is not checked out")
        java = source.read_text(encoding="utf-8")
        for key in broker:
            with self.subTest(key=key):
                self.assertRegex(java, rf"private\s+[\w<>]+\s+{key}\b")
        self.assertIs(broker["missionFederationDisruptionEnabled"], False)

    def test_one_unprivileged_pod_owns_the_policy_volume(self):
        self.assertEqual(self.deployment["spec"]["replicas"], 1)
        self.assertEqual(self.deployment["spec"]["strategy"], {"type": "Recreate"})
        self.assertEqual(self.pod["securityContext"]["runAsUser"], 1000)
        self.assertIs(self.pod["securityContext"]["runAsNonRoot"], True)
        self.assertIs(self.pod["automountServiceAccountToken"], False)
        for container in self.pod["initContainers"] + self.pod["containers"]:
            with self.subTest(container=container["name"]):
                self.assertIs(container["securityContext"]["allowPrivilegeEscalation"], False)
                self.assertEqual(container["securityContext"]["capabilities"], {"drop": ["ALL"]})
        mounts = {m["name"]: m for m in self.pod["containers"][0]["volumeMounts"]}
        self.assertEqual(mounts["data"]["mountPath"], "/opt/tak/federation-hub/data")
        self.assertIs(mounts["certs"]["readOnly"], True)

    def test_the_image_links_the_hubs_state_into_the_mounted_directory(self):
        dockerfile = (ROOT / ".github/container-and-chart/fedhub/Dockerfile").read_text(encoding="utf-8")
        for name in ("authorized_users.yml", "ui_generated_policy.json", "policies"):
            with self.subTest(path=name):
                self.assertIn(f"ln -s data/{name} /opt/tak/federation-hub/{name}", dockerfile)

    def test_bad_values_fail_the_render_with_their_path(self):
        cases = [
            ({"federation": {"v1Enabled": False, "v2Enabled": False}}, "cannot both be false"),
            ({"federation": {"v2Enabled": "yes"}}, "federation.v2Enabled must be true or false"),
            ({"heap": {"broker": "big"}}, "heap.broker must be a whole number"),
            ({"heap": {"policy": 8}}, "heap.policy must be at least 64"),
            ({"config": {"clientTimeoutSeconds": 1.5}}, "config.clientTimeoutSeconds must be a whole number"),
            ({"remoteHubs": [{"host": "hub.example.com", "port": 70000}]}, "remoteHubs[].port must be at most 65535"),
            ({"remoteHubs": [{"port": 9102}]}, "remoteHubs entries need a host"),
        ]
        for values, message in cases:
            with self.subTest(message=message):
                with self.assertRaises(RuntimeError) as raised:
                    render(values)
                self.assertIn(message, str(raised.exception))

    def test_the_package_resource_can_be_left_out_for_a_cluster_without_uds(self):
        docs = render({"udsPackage": {"enabled": False}})
        self.assertNotIn(("Package", "federation-hub"), docs)
        self.assertIn(("Deployment", "federation-hub"), docs)

    def test_helm_test_checks_the_listeners_the_values_ask_for(self):
        def env(values):
            result = subprocess.run(
                ["helm", "template", "fh", str(CHART), "--show-only", "templates/tests/listeners.yaml", "-f", "-"],
                input=yaml.safe_dump(values), capture_output=True, text=True, timeout=120, check=True,
            )
            pod = yaml.safe_load(result.stdout)
            self.assertEqual(pod["metadata"]["annotations"]["helm.sh/hook"], "test")
            # hook-succeeded would delete the pod before `helm test --logs`
            # reads it; the first CI run of the matrix failed on exactly that.
            self.assertEqual(pod["metadata"]["annotations"]["helm.sh/hook-delete-policy"], "before-hook-creation")
            return {e["name"]: e["value"].split() for e in pod["spec"]["containers"][0]["env"] if "value" in e}

        default = env({})
        self.assertEqual((default["OPEN_PORTS"], default["CLOSED_PORTS"]), (["9100", "9102"], ["9101"]))
        v1_only = env({"federation": {"v1Enabled": True, "v2Enabled": False}})
        self.assertEqual((v1_only["OPEN_PORTS"], v1_only["CLOSED_PORTS"]), (["9100", "9101"], ["9102"]))

    def test_every_ci_configuration_renders_and_names_what_to_expect(self):
        files = sorted((CHART / "ci").glob("*-values.yaml"))
        self.assertGreaterEqual(len(files), 4)
        for path in files:
            with self.subTest(configuration=path.name):
                values = yaml.safe_load(path.read_text(encoding="utf-8"))
                self.assertIn("expect", values, "the matrix reads back the values under expect:")
                render({k: v for k, v in values.items() if k != "expect"})

    def test_ci_runs_the_matrix_on_a_cluster(self):
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        self.assertIn("charts/federation-hub/**", workflow)
        self.assertIn("./charts/federation-hub/ci/matrix.sh fedhub-ci/takserver-federation-hub", workflow)
        self.assertLess(workflow.index("k3d-load-image.sh fedhub"), workflow.index("ci/matrix.sh"))
        # k3d image import exits 0 when the import fails; the script checks.
        self.assertNotIn("k3d image import -c fedhub", workflow)
        subprocess.run(["bash", "-n", str(CHART / "ci/matrix.sh")], check=True)

    def test_no_package_deploys_the_chart_yet(self):
        for path in ("zarf.yaml", "common/zarf.yaml"):
            with self.subTest(file=path):
                self.assertNotIn("federation-hub", (ROOT / path).read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
