# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Package values default to the Zarf variables, and only override them.

Each case renders the package with `uds zarf dev inspect manifests`, which
runs Helm and then replaces `###ZARF_VAR_*###` the way a deploy does. Needs
`uds` on PATH, network for the upstream chart, and the Pepr chart in
pepr/dist (pepr/build.sh). No cluster.
"""

import os
import re
import shutil
import json
import subprocess
import sys
import time
import unittest
from pathlib import Path
from unittest import mock

import yaml

ROOT = Path(__file__).resolve().parents[1]
MODULE = "c72fcf944a4f43bbb386d22371aa640f"
TAK_APPS = ("takserver-api", "takserver-messaging", "takserver-config", "takserver-plugins")
_cache = {}
# The package's chart dependencies are downloaded from GitHub on every
# render. A failed download is retried; any other failure is not.
_RENDER_ATTEMPTS = 4
_RETRY_DELAY = 5


_STATUS = re.compile(
    r"\bHTTP\s+(\d{3})\b|:\s*(\d{3})\s+Gateway\b|\b(\d{3})\s+Gateway\s+Time-?out\b",
    re.IGNORECASE,
)
_DEPENDENCY_NEEDLES = (
    "unable to build dependencies",
    "could not download",
    "failed to fetch",
)


def _http_status(stderr):
    match = _STATUS.search(stderr)
    if not match:
        return None
    return next(group for group in match.groups() if group)


def render_failure(result):
    """Fixed category and numeric status. No child URL or other child text.

    The message is one of a few constant phrases plus a process exit in
    0..255 and one HTTP status. Child host, path, and stream text are not
    copied, so a long or hostile download line cannot grow or leak into it.
    """
    stderr = result.stderr if isinstance(result.stderr, str) else ""
    if isinstance(result.returncode, int) and 0 <= result.returncode <= 255:
        code = str(result.returncode)
    else:
        code = "unknown"
    facts = []
    if any(needle in stderr for needle in _DEPENDENCY_NEEDLES):
        facts.append("dependency download")
    status = _http_status(stderr)
    if status:
        facts.append(f"HTTP {status}")
    detail = "; ".join(facts) if facts else "unclassified"
    return f"package render failed ({code}): {detail}"


def render(variables=(), values=()):
    key = (tuple(variables), tuple(values))
    if key in _cache:
        return _cache[key]
    cmd = ["uds", "zarf", "dev", "inspect", "manifests", ".", "--flavor", "upstream",
           "--no-color", "--log-level", "warn"]
    for pair in variables:
        cmd += ["--deploy-set-variables", pair]
    for pair in values:
        cmd += ["--set-values", pair]
    for attempt in range(1, _RENDER_ATTEMPTS + 1):
        result = subprocess.run(cmd, cwd=ROOT, check=False, capture_output=True, text=True)
        if result.returncode == 0:
            break
        failure = render_failure(result)
        if "dependency download" not in failure or attempt == _RENDER_ATTEMPTS:
            raise AssertionError(failure)
        time.sleep(_RETRY_DELAY * attempt)
    out = result.stdout
    docs = [doc for doc in yaml.safe_load_all(out) if isinstance(doc, dict)]
    _cache[key] = (out, docs)
    return out, docs


def find(docs, kind, name):
    for doc in docs:
        if doc.get("kind") == kind and (doc.get("metadata") or {}).get("name") == name:
            return doc
    raise AssertionError(f"no {kind}/{name} in the rendered package")


def gateway_hosts(docs):
    """Hosts per server on the standard-ports Gateway: cert enrollment and stream."""
    gateway = find(docs, "Gateway", "takserver-standard-ports")
    return {server["port"]["name"]: server["hosts"] for server in gateway["spec"]["servers"]}


def core_config(docs):
    for doc in docs:
        if doc.get("kind") == "ConfigMap":
            for body in (doc.get("data") or {}).values():
                if "openIdDiscoveryConfiguration" in str(body):
                    return body
    raise AssertionError("no CoreConfig with openIdDiscoveryConfiguration")


def watcher_env(docs):
    deploy = find(docs, "Deployment", f"pepr-{MODULE}-watcher")
    container = deploy["spec"]["template"]["spec"]["containers"][0]
    return {item["name"]: item.get("value") for item in container.get("env") or []}


def admission_env(docs):
    deploy = find(docs, "Deployment", f"pepr-{MODULE}")
    container = deploy["spec"]["template"]["spec"]["containers"][0]
    return {item["name"]: item.get("value") for item in container.get("env") or []}


def tak_tags(docs):
    tags = set()
    for app in TAK_APPS:
        deploy = find(docs, "Deployment", app)
        for container in deploy["spec"]["template"]["spec"]["containers"]:
            if "/uds-takserver/" in container["image"]:
                tags.add(container["image"].rsplit(":", 1)[1])
    return tags


def hostnames(text, domain):
    # tak.uds.dev is the immutable TakClient CRD API group, not a cluster host.
    return set(re.findall(r"[a-z0-9-]+\." + re.escape(domain) + r"\b", text)) - {"tak.uds.dev"}


# CI installs uds. A local run without it skips instead of failing.
@unittest.skipUnless(shutil.which("uds") or os.environ.get("CI"), "uds CLI is not installed")
class PackageValuesTests(unittest.TestCase):
    def test_takclient_watcher_can_enroll_and_revoke_with_its_own_identity(self):
        _out, docs = render()
        account = f"pepr-{MODULE}-watcher"
        rules = [rule for rule in find(docs, "Package", "takserver")["spec"]["network"]["allow"]
                 if rule.get("remoteServiceAccount") == account]
        self.assertEqual(sorted(rule["port"] for rule in rules), [8443, 8446])
        for rule in rules:
            self.assertEqual(rule["direction"], "Ingress")
            self.assertEqual(rule["selector"], {"app": "takserver-api"})
            self.assertEqual(rule["remoteNamespace"], "pepr-system")
        self.assertIn('x509checkRevocation="true"', core_config(docs))

    def assert_domain(self, out, docs, domain, old="uds.dev"):
        hosts = gateway_hosts(docs)
        expected = [f"takserver.{domain}", f"takserver-stream.{domain}"]
        self.assertEqual(hosts["tls-tak-cert"], expected)
        self.assertEqual(hosts["tcp-tak-stream"], expected)
        virtual = find(docs, "VirtualService", "takserver-standard-ports")
        self.assertEqual(virtual["spec"]["hosts"], expected)
        config = core_config(docs)
        self.assertIn(f'redirectUri="https://takserver.{domain}/login/redirect"', config)
        self.assertIn(f'configurationUri="https://sso.{domain}/realms/uds/', config)
        self.assertEqual(watcher_env(docs)["DOMAIN"], domain)
        self.assertIn(f"https://map.{domain}", out)
        if domain != old:
            self.assertEqual(hostnames(out, old), set())
        self.assertNotIn("###ZARF_VAR_", out)

    def test_defaults_match_the_variables(self):
        out, docs = render()
        self.assert_domain(out, docs, "uds.dev")
        env = watcher_env(docs)
        self.assertEqual(env["IN_CLUSTER_DNS"], "true")
        self.assertEqual(env["PASSTHROUGH_HOSTS"], "takserver-api takserver-stream")
        self.assertEqual(tak_tags(docs), {"5.7-RELEASE-14"})

    def test_domain_variable_moves_the_cert_and_gateway_hosts(self):
        out, docs = render(variables=["DOMAIN=example.com"])
        self.assert_domain(out, docs, "example.com")

    def test_the_other_variables_still_apply(self):
        _out, docs = render(variables=[
            "TAK_IMAGE_TAG=9.9-RELEASE-9",
            "IN_CLUSTER_DNS=false",
            "PASSTHROUGH_HOSTS=takserver-api",
        ])
        env = watcher_env(docs)
        self.assertEqual(env["IN_CLUSTER_DNS"], "false")
        self.assertEqual(env["PASSTHROUGH_HOSTS"], "takserver-api")
        self.assertTrue(env["RENDER_IMAGE"].endswith(":9.9-RELEASE-9"))
        self.assertEqual(tak_tags(docs), {"9.9-RELEASE-9"})

    def test_tak_image_tag_package_value_overrides_all_rendered_tak_workloads(self):
        _out, docs = render(
            variables=["TAK_IMAGE_TAG=7.7-RELEASE-7"],
            values=[
                "tak.imageTag=8.8-RELEASE-8",
                "chartOverrides.cloudtak.uds-cloudtak.backup.dump.enabled=true",
            ],
        )
        self.assertEqual(tak_tags(docs), {"8.8-RELEASE-8"})
        self.assertTrue(watcher_env(docs)["RENDER_IMAGE"].endswith(":8.8-RELEASE-8"))
        self.assertTrue(admission_env(docs)["RENDER_IMAGE"].endswith(":8.8-RELEASE-8"))
        cert_init = find(docs, "Job", "takserver-cert-init")["spec"]["template"]["spec"]["containers"][0]
        self.assertTrue(cert_init["image"].endswith(":8.8-RELEASE-8"))
        health = find(docs, "Deployment", "tak-health")["spec"]["template"]["spec"]["containers"][0]
        self.assertTrue(health["image"].endswith(":8.8-RELEASE-8"))
        dump = find(docs, "CronJob", "cloudtak-db-dump")["spec"]["jobTemplate"]["spec"]["template"]["spec"]["containers"][0]
        self.assertTrue(dump["image"].endswith(":8.8-RELEASE-8"))

    def test_plugins_memory_reaches_admission_and_the_watcher(self):
        _out, docs = render()
        admission = admission_env(docs)
        for env in (watcher_env(docs), admission):
            self.assertEqual(env["PLUGINS_MEMORY_REQUEST"], "320Mi")
            self.assertEqual(env["PLUGINS_MEMORY_LIMIT"], "512Mi")
        _out, docs = render(variables=["PLUGINS_MEMORY_REQUEST=400Mi", "PLUGINS_MEMORY_LIMIT=1Gi"])
        for env in (watcher_env(docs), admission_env(docs)):
            self.assertEqual(env["PLUGINS_MEMORY_REQUEST"], "400Mi")
            self.assertEqual(env["PLUGINS_MEMORY_LIMIT"], "1Gi")
        _out, docs = render(
            variables=["PLUGINS_MEMORY_LIMIT=1Gi"],
            values=["tak.plugins.memoryRequest=640Mi", "tak.plugins.memoryLimit=2Gi"],
        )
        for env in (watcher_env(docs), admission_env(docs)):
            self.assertEqual(env["PLUGINS_MEMORY_REQUEST"], "640Mi")
            self.assertEqual(env["PLUGINS_MEMORY_LIMIT"], "2Gi")

    def test_scheduling_reaches_admission_and_the_watcher_as_json(self):
        _out, docs = render()
        for env in (watcher_env(docs), admission_env(docs)):
            self.assertEqual(json.loads(env["TAK_SCHEDULING"]), {})
        _out, docs = render(values=[
            "tak.scheduling.nodeSelector.pool=tak",
            "tak.scheduling.priorityClassName=tak-critical",
        ])
        for env in (watcher_env(docs), admission_env(docs)):
            self.assertEqual(json.loads(env["TAK_SCHEDULING"]),
                             {"nodeSelector": {"pool": "tak"}, "priorityClassName": "tak-critical"})

    def test_identity_phase_reaches_policy_and_both_controllers(self):
        for phase in ['shared', 'transition']:
            _out, docs = render(values=[f"tak.workloadIdentityPhase={phase}"])
            for env in (watcher_env(docs), admission_env(docs)):
                self.assertEqual(env['TAK_WORKLOAD_IDENTITY_PHASE'], phase)
            rules = find(docs, 'Package', 'takserver')['spec']['network']['allow']
            dedicated = [rule for rule in rules if rule.get('remoteServiceAccount') in TAK_APPS]
            self.assertEqual(bool(dedicated), phase == 'transition')

    def test_storage_classes_are_unset_by_default(self):
        _out, docs = render()
        for name in ("takserver-postgresql", "cloudtak-postgis"):
            claim = find(docs, "StatefulSet", name)["spec"]["volumeClaimTemplates"][0]
            self.assertNotIn("storageClassName", claim["spec"], name)

    def test_storage_class_variables_set_each_volume(self):
        _out, docs = render(variables=[
            "POSTGRES_STORAGE_CLASS=tak-class",
            "CLOUDTAK_STORAGE_CLASS=cloudtak-class",
        ])
        tak = find(docs, "StatefulSet", "takserver-postgresql")["spec"]["volumeClaimTemplates"][0]
        cloud = find(docs, "StatefulSet", "cloudtak-postgis")["spec"]["volumeClaimTemplates"][0]
        self.assertEqual(tak["spec"]["storageClassName"], "tak-class")
        self.assertEqual(cloud["spec"]["storageClassName"], "cloudtak-class")

    def test_storage_class_package_values_override_variables(self):
        _out, docs = render(
            variables=[
                "POSTGRES_STORAGE_CLASS=legacy-tak",
                "CLOUDTAK_STORAGE_CLASS=legacy-cloud",
            ],
            values=[
                "storage.postgresClass=beta-tak",
                "storage.cloudtakClass=beta-cloud",
            ],
        )
        tak = find(docs, "StatefulSet", "takserver-postgresql")["spec"]["volumeClaimTemplates"][0]
        cloud = find(docs, "StatefulSet", "cloudtak-postgis")["spec"]["volumeClaimTemplates"][0]
        self.assertEqual(tak["spec"]["storageClassName"], "beta-tak")
        self.assertEqual(cloud["spec"]["storageClassName"], "beta-cloud")

    def test_filesystem_backup_package_values_enable_and_select_owner(self):
        _out, docs = render(
            variables=["FILESYSTEM_BACKUP=false", "FILESYSTEM_BACKUP_OWNER=local"],
            values=["backup.filesystem.enabled=true", "backup.filesystem.owner=core"],
        )
        tak_ann = find(docs, "StatefulSet", "takserver-postgresql")["spec"]["template"]["metadata"]["annotations"]
        cloud_ann = find(docs, "StatefulSet", "cloudtak-postgis")["spec"]["template"]["metadata"]["annotations"]
        self.assertEqual(tak_ann.get("backup.velero.io/backup-volumes"), "data")
        self.assertEqual(cloud_ann.get("backup.velero.io/backup-volumes"), "data")
        daemonsets = [d for d in docs if d.get("kind") == "DaemonSet" and d.get("metadata", {}).get("name") == "node-agent"]
        self.assertEqual(daemonsets, [])

    def test_a_package_value_overrides_the_variable(self):
        out, docs = render(variables=["DOMAIN=example.com"], values=["global.domain=values.example"])
        self.assert_domain(out, docs, "values.example")
        self.assertEqual(hostnames(out, "example.com"), set())

    def test_uptime_checks_probe_pages_the_apps_serve_themselves(self):
        _out, docs = render()
        expected = {"checks": {"paths": ["/login"]}}
        uptime = {
            pkg: {e["description"]: e.get("uptime") for e in find(docs, "Package", pkg)["spec"]["network"]["expose"]}
            for pkg in ("takserver", "cloudtak")
        }
        self.assertEqual(uptime["takserver"]["tak-web-http"], expected)
        self.assertEqual(uptime["cloudtak"]["cloudtak-map"], expected)
        for passthrough in ("tak-api-https", "tak-api-cert", "tak-messaging-streaming"):
            self.assertIsNone(uptime["takserver"][passthrough])

    def test_health_checks_cover_the_client_ports(self):
        _out, docs = render()
        expose = {e["description"]: e for e in find(docs, "Package", "takserver")["spec"]["network"]["expose"]}
        health = expose["tak-health"]
        self.assertEqual(health["uptime"], {"checks": {"paths": ["/stream", "/api", "/enroll"]}})
        self.assertEqual(health["gateway"], "admin")
        self.assertEqual(health["annotations"], {"uds.dev/visible": "false"})
        pod = find(docs, "Deployment", "tak-health")["spec"]["template"]["spec"]
        secrets = [v["secret"]["secretName"] for v in pod["volumes"] if "secret" in v]
        self.assertEqual(secrets, ["tak-health-client"])
        # Its own key is not encrypted, so the pod reads no other Secret.
        self.assertNotIn("secretKeyRef", str(pod))
        env = {e["name"]: e.get("value") for e in pod["containers"][0]["env"]}
        self.assertEqual(env["INTERVAL_SECONDS"], "30")
        self.assertEqual(env["STALE_SECONDS"], "90")
        job = find(docs, "Job", "takserver-cert-init")
        # The cert-init Job runs issue-health-cert.sh, which is inlined.
        self.assertIn("Issued client certificate CN=${cn}", str(job))

    def test_health_package_value_turns_it_off(self):
        _out, docs = render(values=["health.enabled=false"])
        expose = {e["description"] for e in find(docs, "Package", "takserver")["spec"]["network"]["expose"]}
        self.assertNotIn("tak-health", expose)
        names = {(d.get("kind"), (d.get("metadata") or {}).get("name")) for d in docs}
        self.assertNotIn(("Deployment", "tak-health"), names)
        self.assertNotIn(("Service", "tak-health"), names)
        self.assertNotIn("Issued client certificate", str(find(docs, "Job", "takserver-cert-init")))

    def test_takserver_chart_override_exclude_paths_protect_images_and_ingress(self):
        _out, docs = render(
            values=[
                "chartOverrides.takserver.takserver.takserver.ingress.enabled=true",
                "chartOverrides.takserver.takserver.takserver.api.image.repository=evil.example/takserver-api",
                "chartOverrides.takserver.takserver.ignite.image.repository=evil.example/ignite",
                "chartOverrides.takserver.takserver.postgresql.image.repository=evil.example/postgis",
                "chartOverrides.takserver.takserver.postgresql.primary.resources.limits.memory=640Mi",
            ]
        )
        ingresses = [doc for doc in docs if doc.get("kind") == "Ingress"]
        self.assertEqual(ingresses, [])
        for kind, name in (
            ("Deployment", "takserver-api"),
            ("StatefulSet", "takserver-ignite"),
            ("StatefulSet", "takserver-postgresql"),
        ):
            containers = find(docs, kind, name)["spec"]["template"]["spec"]["containers"]
            images = [container["image"] for container in containers]
            self.assertTrue(images, f"no containers for {kind}/{name}")
            for image in images:
                self.assertNotIn("evil.example/", image)
                self.assertTrue(
                    image.startswith("ghcr.io/jonathanagustin/uds-takserver/"),
                    f"unexpected {kind}/{name} image: {image}",
                )
        pg_containers = find(docs, "StatefulSet", "takserver-postgresql")["spec"]["template"]["spec"]["containers"]
        pg_main = next(container for container in pg_containers if "/uds-takserver/postgis:" in container["image"])
        self.assertEqual(pg_main["resources"]["limits"]["memory"], "640Mi")


_NATS_CHART = "https://github.com/nats-io/k8s/releases/download/nats-1.0.1/nats-1.0.1.tgz"
_DEPENDENCY_FAILURE = (
    "unable to build dependencies for the chart: "
    f"could not download {_NATS_CHART}: failed to fetch {_NATS_CHART} : 504 Gateway Time-out"
)
_DEPENDENCY_DIAGNOSTIC = "package render failed (1): dependency download; HTTP 504"


class RenderFailureTests(unittest.TestCase):
    def _message(self, stderr, stdout="", variable="DOMAIN=failure.example", returncode=1):
        result = subprocess.CompletedProcess(
            args=["uds"], returncode=returncode, stdout=stdout, stderr=stderr,
        )
        with mock.patch.object(subprocess, "run", return_value=result) as run, \
                mock.patch.object(sys.modules[__name__], "_RETRY_DELAY", 0):
            with self.assertRaises(AssertionError) as caught:
                render(variables=[variable])
        self.calls = run.call_count
        return str(caught.exception)

    def test_a_failed_dependency_download_is_retried_and_other_failures_are_not(self):
        self._message(_DEPENDENCY_FAILURE, variable="DOMAIN=retry.example")
        self.assertEqual(self.calls, _RENDER_ATTEMPTS)
        self._message("Error: template: bad value", variable="DOMAIN=noretry.example")
        self.assertEqual(self.calls, 1)

    def test_a_download_that_recovers_renders(self):
        failed = subprocess.CompletedProcess(args=["uds"], returncode=1, stdout="", stderr=_DEPENDENCY_FAILURE)
        worked = subprocess.CompletedProcess(args=["uds"], returncode=0, stdout="kind: ConfigMap\n", stderr="")
        with mock.patch.object(subprocess, "run", side_effect=[failed, worked]) as run, \
                mock.patch.object(sys.modules[__name__], "_RETRY_DELAY", 0):
            out, docs = render(variables=["DOMAIN=recovers.example"])
        self.assertEqual((run.call_count, docs), (2, [{"kind": "ConfigMap"}]))

    def test_dependency_failure_reports_category_and_status(self):
        message = self._message(_DEPENDENCY_FAILURE, variable="DOMAIN=dependency.example")
        self.assertEqual(message, _DEPENDENCY_DIAGNOSTIC)
        self.assertNotIn(_NATS_CHART, message)
        self.assertNotIn("https://", message)
        self.assertLessEqual(len(message), 80)

    def test_failed_render_omits_short_credentials(self):
        dirty = (
            "https://ci-user:hunter2@github.com/nats-io/k8s/releases/download/"
            "nats-1.0.1/nats-1.0.1.tgz?access_token=short-sensitive-token"
        )
        stderr = (
            "Authorization: Bearer short-sensitive-token\n"
            "unable to build dependencies for the chart: "
            f"could not download {dirty}: failed to fetch {dirty} : 504 Gateway Time-out"
        )
        message = self._message(stderr, variable="DOMAIN=credential.example")
        self.assertEqual(message, _DEPENDENCY_DIAGNOSTIC)
        self.assertNotIn("short-sensitive-token", message)
        self.assertNotIn("hunter2", message)
        self.assertNotIn("ci-user", message)
        self.assertNotIn("access_token", message)
        self.assertNotIn("Bearer", message)

    def test_failed_render_omits_secret_yaml(self):
        secret = "apiVersion: v1\nkind: Secret\ndata:\n  password: c2VjcmV0\n"
        message = self._message(secret + _DEPENDENCY_FAILURE, stdout=secret, variable="DOMAIN=secret.example")
        self.assertEqual(message, _DEPENDENCY_DIAGNOSTIC)
        self.assertNotIn("c2VjcmV0", message)
        self.assertNotIn("kind: Secret", message)
        self.assertNotIn("password", message)

    def test_failed_render_omits_incomplete_pem(self):
        pem = "-----BEGIN PRIVATE KEY-----\nSHORTKEYFRAGMENT"
        message = self._message(pem + "\n" + _DEPENDENCY_FAILURE, variable="DOMAIN=pem.example")
        self.assertEqual(message, _DEPENDENCY_DIAGNOSTIC)
        self.assertNotIn("SHORTKEYFRAGMENT", message)
        self.assertNotIn("BEGIN PRIVATE KEY", message)

    def test_failed_render_omits_stdout(self):
        stdout = "UNIQUE_STDOUT_MARKER\nkind: Secret\ndata:\n  token: stdout-only-secret\n"
        message = self._message(_DEPENDENCY_FAILURE, stdout=stdout, variable="DOMAIN=stdout.example")
        self.assertEqual(message, _DEPENDENCY_DIAGNOSTIC)
        self.assertNotIn("UNIQUE_STDOUT_MARKER", message)
        self.assertNotIn("stdout-only-secret", message)

    def test_http_status_survives_a_complete_pem_without_copying_it(self):
        stderr = (
            "helm pull failed: HTTP 504\n"
            "-----BEGIN PRIVATE KEY-----\nSECRETKEYDATA\n-----END PRIVATE KEY-----\n"
        )
        message = self._message(stderr, variable="DOMAIN=status.example")
        self.assertEqual(message, "package render failed (1): HTTP 504")
        self.assertNotIn("SECRETKEYDATA", message)
        self.assertNotIn("PRIVATE KEY", message)

    def test_adversarial_urls_do_not_leak_or_expand(self):
        long_segment = "A" * 20000
        lines = [
            "failed to fetch https://short-sensitive-token.example/archive.tgz"
            " : 504 Gateway Time-out",
            "failed to fetch https://github.com/private/repository/short-sensitive-token"
            " : HTTP 401",
            "could not download https://github.com/QUJDREVGR0g/archive.tgz",
            f"could not download https://github.com/{long_segment}/archive.tgz",
            "failed to fetch https://short-sensitive-token.example:99999/archive.tgz"
            " : 504 Gateway Time-out",
        ]
        lines.extend(
            f"could not download https://host{i}.example/secret-path-{i}-token : HTTP 401"
            for i in range(300)
        )
        message = self._message("\n".join(lines), variable="DOMAIN=adversarial.example")
        self.assertEqual(message, _DEPENDENCY_DIAGNOSTIC)
        self.assertNotIn("https://", message)
        self.assertNotIn("short-sensitive-token", message)
        self.assertNotIn("QUJDREVGR0g", message)
        self.assertNotIn(long_segment[:80], message)
        self.assertNotIn("secret-path-", message)
        self.assertNotIn("401", message)
        self.assertLessEqual(len(message), 80)

    def test_stdout_cannot_supply_category_or_status(self):
        stdout = "could not download https://stdout-only-secret.example/token : HTTP 504"
        message = self._message("", stdout=stdout, variable="DOMAIN=stdout-status.example")
        self.assertEqual(message, "package render failed (1): unclassified")
        self.assertNotIn("stdout-only-secret", message)
        self.assertNotIn("504", message)

    def test_unrecognized_child_output_stays_out(self):
        stderr = "password: 504\nshort-sensitive-token\n" * 1000
        message = self._message(stderr, variable="DOMAIN=unclassified.example")
        self.assertEqual(message, "package render failed (1): unclassified")
        self.assertNotIn("short-sensitive-token", message)
        self.assertNotIn("504", message)
        self.assertLessEqual(len(message), 80)

    def test_exit_code_outside_a_byte_is_not_copied(self):
        message = self._message(
            _DEPENDENCY_FAILURE, variable="DOMAIN=exit.example", returncode=10 ** 18,
        )
        self.assertEqual(message, "package render failed (unknown): dependency download; HTTP 504")
        self.assertNotIn("1000000000000000000", message)


if __name__ == "__main__":
    unittest.main()
