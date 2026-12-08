# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Render CloudTAK's optional file store without a cluster."""

import base64
import re
import shutil
import subprocess
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
S3_ENV = ("ASSET_BUCKET", "AWS_REGION", "AWS_S3_Endpoint", "AWS_S3_AccessKeyId", "AWS_S3_SecretAccessKey")


@unittest.skipUnless(shutil.which("helm"), "helm CLI is not installed")
class FileStoreRenderTests(unittest.TestCase):
    def render(self, values=None, check=True):
        return subprocess.run(
            ["helm", "template", "cloudtak", str(ROOT / "charts/cloudtak"), "-f", "-"],
            input=yaml.safe_dump(values or {}), text=True, capture_output=True, check=check,
        )

    def docs(self, values=None):
        return [doc for doc in yaml.safe_load_all(self.render(values).stdout) if doc]

    @staticmethod
    def find(docs, kind, name):
        return next((doc for doc in docs if doc["kind"] == kind and doc["metadata"]["name"] == name), None)

    def cloudtak_env(self, docs):
        deployment = self.find(docs, "Deployment", "cloudtak")
        container = next(c for c in deployment["spec"]["template"]["spec"]["containers"] if c["name"] == "cloudtak")
        return {entry["name"]: entry for entry in container["env"]}

    def allow(self, docs):
        return self.find(docs, "Package", "cloudtak")["spec"]["network"]["allow"]

    def test_default_renders_no_store(self):
        docs = self.docs()
        self.assertIsNone(self.find(docs, "StatefulSet", "cloudtak-garage"))
        self.assertIsNone(self.find(docs, "Service", "cloudtak-garage"))
        self.assertIsNone(self.find(docs, "ConfigMap", "cloudtak-garage"))
        env = self.cloudtak_env(docs)
        for name in S3_ENV:
            self.assertNotIn(name, env)
        self.assertFalse([key for key in self.find(docs, "Secret", "cloudtak")["data"] if key.startswith("FILE_STORE_")])
        self.assertFalse([rule for rule in self.allow(docs) if "file store" in rule["description"]])

    def test_enabled_renders_garage_and_wires_cloudtak(self):
        docs = self.docs({"fileStore": {"enabled": True}})
        statefulset = self.find(docs, "StatefulSet", "cloudtak-garage")
        pod = statefulset["spec"]["template"]["spec"]
        container = pod["containers"][0]
        self.assertEqual(container["image"], "docker.io/dxflrs/garage:v2.6.0")
        self.assertEqual(container["command"], ["/garage", "server", "--single-node", "--default-bucket"])
        # Restricted pod security: not root, no privilege, read-only root.
        self.assertTrue(pod["securityContext"]["runAsNonRoot"])
        self.assertNotEqual(pod["securityContext"]["runAsUser"], 0)
        self.assertFalse(pod["automountServiceAccountToken"])
        self.assertEqual(container["securityContext"], {
            "allowPrivilegeEscalation": False, "readOnlyRootFilesystem": True, "capabilities": {"drop": ["ALL"]}})
        self.assertEqual(statefulset["spec"]["volumeClaimTemplates"][0]["spec"]["resources"]["requests"]["storage"], "5Gi")
        self.assertNotIn("storageClassName", statefulset["spec"]["volumeClaimTemplates"][0]["spec"])

        config = self.find(docs, "ConfigMap", "cloudtak-garage")["data"]["garage.toml"]
        # IPv4 by default: Garage exits on "[::]" where the host has no IPv6.
        self.assertIn('api_bind_addr = "0.0.0.0:3900"', config)
        self.assertNotIn("[::]", config)
        # Only the S3 port listens on the pod address. The admin API has no
        # token, so it and the RPC port stay on loopback.
        self.assertIn('rpc_bind_addr = "127.0.0.1:3901"', config)
        self.assertIn('[admin]\napi_bind_addr = "127.0.0.1:3903"', config)
        self.assertIn("replication_factor = 1", config)

        env = self.cloudtak_env(docs)
        self.assertEqual(env["ASSET_BUCKET"]["value"], "cloudtak")
        self.assertEqual(env["AWS_REGION"]["value"], "us-east-1")
        self.assertEqual(env["AWS_S3_Endpoint"]["value"], "http://cloudtak-garage:3900")
        self.assertEqual(env["AWS_S3_AccessKeyId"]["valueFrom"]["secretKeyRef"],
                         {"name": "cloudtak", "key": "FILE_STORE_ACCESS_KEY_ID"})
        self.assertEqual(env["AWS_S3_SecretAccessKey"]["valueFrom"]["secretKeyRef"],
                         {"name": "cloudtak", "key": "FILE_STORE_SECRET_ACCESS_KEY"})
        # Garage reads the same key pair CloudTAK presents.
        garage_env = {entry["name"]: entry for entry in container["env"]}
        self.assertEqual(garage_env["GARAGE_DEFAULT_ACCESS_KEY"]["valueFrom"],
                         env["AWS_S3_AccessKeyId"]["valueFrom"])
        self.assertEqual(garage_env["GARAGE_DEFAULT_SECRET_KEY"]["valueFrom"],
                         env["AWS_S3_SecretAccessKey"]["valueFrom"])
        self.assertEqual(garage_env["GARAGE_DEFAULT_BUCKET"]["value"], env["ASSET_BUCKET"]["value"])

    def test_generated_keys_use_garage_formats(self):
        data = self.find(self.docs({"fileStore": {"enabled": True}}), "Secret", "cloudtak")["data"]
        decode = lambda key: base64.b64decode(data[key]).decode()
        self.assertRegex(decode("FILE_STORE_ACCESS_KEY_ID"), r"^GK[0-9a-f]{24}$")
        self.assertRegex(decode("FILE_STORE_SECRET_ACCESS_KEY"), r"^[0-9a-f]{64}$")
        self.assertRegex(decode("FILE_STORE_RPC_SECRET"), r"^[0-9a-f]{64}$")

    def test_enabled_adds_only_the_store_rules(self):
        rules = [rule for rule in self.allow(self.docs({"fileStore": {"enabled": True}}))
                 if "file store" in rule["description"]]
        self.assertEqual(len(rules), 2)
        egress = next(rule for rule in rules if rule["direction"] == "Egress")
        ingress = next(rule for rule in rules if rule["direction"] == "Ingress")
        self.assertEqual((egress["selector"], egress["remoteSelector"], egress["port"]),
                         ({"app": "cloudtak"}, {"app": "cloudtak-garage"}, 3900))
        self.assertEqual((ingress["selector"], ingress["remoteSelector"], ingress["port"]),
                         ({"app": "cloudtak-garage"}, {"app": "cloudtak"}, 3900))
        self.assertEqual(ingress["remoteServiceAccount"], "cloudtak")
        for rule in rules:
            self.assertNotIn("remoteGenerated", rule)

    def test_values_reach_the_store(self):
        docs = self.docs({"fileStore": {"enabled": True, "bucket": "files", "storage": "20Gi",
                                        "storageClass": "fast", "bindAddress": "[::]"}})
        claim = self.find(docs, "StatefulSet", "cloudtak-garage")["spec"]["volumeClaimTemplates"][0]["spec"]
        self.assertEqual(claim["resources"]["requests"]["storage"], "20Gi")
        self.assertEqual(claim["storageClassName"], "fast")
        config = self.find(docs, "ConfigMap", "cloudtak-garage")["data"]["garage.toml"]
        self.assertIn('api_bind_addr = "[::]:3900"', config)
        self.assertIn('rpc_bind_addr = "127.0.0.1:3901"', config)
        self.assertEqual(self.cloudtak_env(docs)["ASSET_BUCKET"]["value"], "files")

    def test_filesystem_backup_annotates_the_store_volume(self):
        docs = self.docs({"fileStore": {"enabled": True}, "backup": {"filesystem": {"enabled": "true"}}})
        annotations = self.find(docs, "StatefulSet", "cloudtak-garage")["spec"]["template"]["metadata"]["annotations"]
        self.assertEqual(annotations["backup.velero.io/backup-volumes"], "data")

    def test_external_store_replaces_garage(self):
        docs = self.docs({"fileStore": {"enabled": True, "external": {
            "endpoint": "https://s3.example.internal:9000", "secretName": "my-s3"}}})
        self.assertIsNone(self.find(docs, "StatefulSet", "cloudtak-garage"))
        self.assertFalse([key for key in self.find(docs, "Secret", "cloudtak")["data"] if key.startswith("FILE_STORE_")])
        env = self.cloudtak_env(docs)
        self.assertEqual(env["AWS_S3_Endpoint"]["value"], "https://s3.example.internal:9000")
        self.assertEqual(env["AWS_S3_AccessKeyId"]["valueFrom"]["secretKeyRef"], {"name": "my-s3", "key": "accessKeyId"})
        self.assertEqual(env["AWS_S3_SecretAccessKey"]["valueFrom"]["secretKeyRef"],
                         {"name": "my-s3", "key": "secretAccessKey"})
        rules = [rule for rule in self.allow(docs) if "file store" in rule["description"]]
        self.assertEqual(len(rules), 1)
        self.assertEqual((rules[0]["direction"], rules[0]["remoteHost"], rules[0]["port"], rules[0]["remoteProtocol"]),
                         ("Egress", "s3.example.internal", 9000, "TLS"))
        self.assertEqual(rules[0]["serviceAccount"], "cloudtak")

    def test_external_store_egress_can_be_replaced(self):
        docs = self.docs({"fileStore": {"enabled": True, "external": {
            "endpoint": "http://minio.storage.svc.cluster.local:9000", "secretName": "my-s3",
            "egress": {"remoteNamespace": "storage", "remoteSelector": {"app": "minio"}, "port": 9000}}}})
        rule = next(rule for rule in self.allow(docs) if "file store" in rule["description"])
        self.assertEqual((rule["remoteNamespace"], rule["remoteSelector"], rule["port"]),
                         ("storage", {"app": "minio"}, 9000))
        self.assertNotIn("remoteHost", rule)
        self.assertEqual(rule["selector"], {"app": "cloudtak"})

    def test_external_store_requires_a_secret_and_a_url(self):
        missing_secret = self.render({"fileStore": {"enabled": True, "external": {"endpoint": "https://s3.example"}}}, check=False)
        self.assertNotEqual(missing_secret.returncode, 0)
        self.assertIn("fileStore.external.secretName is required", missing_secret.stderr)
        bad_url = self.render({"fileStore": {"enabled": True, "external": {"endpoint": "s3.example", "secretName": "x"}}}, check=False)
        self.assertNotEqual(bad_url.returncode, 0)
        self.assertIn("must be an http or https URL", bad_url.stderr)


class FileStorePackagingTests(unittest.TestCase):
    def test_package_carries_the_image_the_chart_runs(self):
        image = yaml.safe_load((ROOT / "charts/cloudtak/values.yaml").read_text(encoding="utf-8"))["fileStore"]["image"]
        package = yaml.safe_load((ROOT / "zarf.yaml").read_text(encoding="utf-8"))
        component = next(c for c in package["components"] if c["name"] == "cloudtak")
        self.assertIn(image, component["images"])

    def test_default_is_off_and_the_test_bundle_turns_it_on(self):
        values = yaml.safe_load((ROOT / "charts/cloudtak/values.yaml").read_text(encoding="utf-8"))
        self.assertIs(values["fileStore"]["enabled"], False)
        bundle = (ROOT / "bundle/uds-bundle.yaml").read_text(encoding="utf-8")
        self.assertTrue(re.search(r"- path: fileStore\.enabled\n\s+value: true", bundle))

    def test_cluster_check_is_part_of_the_suite(self):
        tasks = yaml.safe_load((ROOT / "tasks/test.yaml").read_text(encoding="utf-8"))["tasks"]
        names = [task["name"] for task in tasks]
        self.assertIn("cloudtak-file-store", names)
        everything = next(task for task in tasks if task["name"] == "all")
        self.assertIn({"task": "cloudtak-file-store"}, everything["actions"])
        self.assertTrue((ROOT / "tests/cloudtak-file-store.sh").is_file())


if __name__ == "__main__":
    unittest.main()
