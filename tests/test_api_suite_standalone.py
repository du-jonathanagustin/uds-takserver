# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The API suite also runs against a standalone TAK Server built from source.

The package deploys TAK Server clustered, and the Test workflow runs the
suite there. The standalone rig is the other shape. It must build from the
submodule, pin the images it runs, and stay out of the per-PR path.
"""

from pathlib import Path
import re
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "tests/crud/standalone/server.sh"
WORKFLOW = ROOT / ".github/workflows/api-suite-standalone.yaml"


class StandaloneRigTests(unittest.TestCase):
    def setUp(self):
        self.script = SCRIPT.read_text(encoding="utf-8")
        self.workflow = WORKFLOW.read_text(encoding="utf-8")

    def test_the_script_parses(self):
        subprocess.run(["bash", "-n", str(SCRIPT)], check=True)

    def test_it_builds_the_bundle_from_the_submodule_with_upstreams_task(self):
        self.assertIn('git -C "${submodule}" archive HEAD', self.script)
        self.assertIn(":takserver-package:buildDocker", self.script)
        # The bundle is keyed by the submodule commit, so a bump rebuilds it.
        self.assertIn('"${state}/bundle/${sha}.zip"', self.script)

    def test_it_applies_the_image_builds_source_patches(self):
        # The server under test has to be the one the package ships. The image
        # Dockerfile patches the TAK source; a rig that built plain upstream
        # would test a different server.
        self.assertIn('"${root}"/.github/container-and-chart/docker/*.patch', self.script)
        # Inside this repository git skips a patch to paths it thinks are
        # outside the directory, and says nothing. The ceiling stops that and
        # the reverse check catches it.
        for step in ('apply --check "${patch}"', 'apply "${patch}"', 'apply --reverse --check "${patch}"'):
            self.assertIn(f'GIT_CEILING_DIRECTORIES="${{state}}" git -C "${{state}}/src" {step}', self.script)
        # A changed patch has to be a different bundle, in build and in up.
        self.assertEqual(self.script.count('sha="$(source_id)"'), 2)
        self.assertIn('cat "${patches[@]}" | sha256sum', self.script)
        dockerfile = (ROOT / ".github/container-and-chart/docker/Dockerfile").read_text(encoding="utf-8")
        applied = set(re.findall(r"COPY (\S+\.patch) ", dockerfile))
        present = {p.name for p in (ROOT / ".github/container-and-chart/docker").glob("*.patch")}
        self.assertTrue(applied)
        self.assertEqual(applied, present, "the image build and the rig must apply the same patches")

    def test_the_server_can_enroll_and_is_marked_disposable(self):
        # Enrollment needs a signing CA, which upstream's example configuration
        # does not have. The CA subject and the name entries have to agree, or
        # TAK fails parsing the issuer when it builds a client keystore.
        self.assertIn('-subj "/O=TAK/OU=standalone/CN=standalone CA"', self.script)
        self.assertIn('ca-signing.jks', self.script)
        self.assertIn('<certificateSigning CA=\\"TAKServer\\">', self.script)
        self.assertIn('grep -q "<certificateSigning CA=\\"TAKServer\\">" "${tak}/CoreConfig.xml"', self.script)
        self.assertIn("export TAK_SIGNING_CA=1", self.script)
        self.assertIn("export TAK_API_ALLOW_CONFIG_WRITES=1", self.script)

    def test_every_image_it_runs_is_pinned_by_digest(self):
        images = re.findall(r'^(?:java|db)_image="([^"]+)"$', self.script, flags=re.M)
        self.assertEqual(len(images), 2)
        for image in images:
            with self.subTest(image=image.split("@")[0]):
                self.assertRegex(image, r"@sha256:[0-9a-f]{64}$")
        # Nothing else is named on a docker run line.
        for line in self.script.splitlines():
            if "docker run" in line and "_image" not in line and not line.rstrip().endswith("\\"):
                self.fail(f"unpinned docker run: {line.strip()}")

    def test_it_takes_the_release_from_the_image_build(self):
        self.assertIn(".github/container-and-chart/docker/docker-bake.hcl", self.script)

    def test_it_fails_if_the_example_configuration_changes_shape(self):
        self.assertIn("the example configuration no longer names tak-database:5432", self.script)

    def test_the_suite_runs_in_both_login_modes(self):
        suite = self.script.split("suite() {", 1)[1].split("\n}\n", 1)[0]
        self.assertEqual(suite.count("playwright test --config playwright.crud.config.ts --project=api"), 2)
        self.assertIn("TAK_CLIENT_CERT=", suite)
        self.assertIn("RUN_TAK_API_MUTATION_E2E=1", suite)
        # A standalone server has no enrollment-only connector.
        self.assertNotIn("TAK_HTTPS_URL=", suite)

    def test_the_workflow_is_weekly_and_on_demand_not_per_pull_request(self):
        self.assertIn("schedule:", self.workflow)
        self.assertIn("workflow_dispatch:", self.workflow)
        paths = self.workflow.split("pull_request:", 1)[1].split("permissions:", 1)[0]
        self.assertEqual(
            sorted(re.findall(r"^\s+- (\S+)$", paths, flags=re.M)),
            [
                ".github/workflows/api-suite-standalone.yaml",
                "pepr/capabilities/takclient-pki.ts",
                "tests/crud/standalone/**",
                "tests/vrtak/**",
            ],
        )
        self.assertIn("contents: read", self.workflow)
        self.assertNotIn("packages: write", self.workflow)

    def test_the_workflow_always_stops_the_server(self):
        stop = self.workflow.split("- name: Stop the server", 1)[1]
        self.assertIn("if: always()", stop)
        self.assertIn("server.sh down", stop)
        order = [self.workflow.index(f"server.sh {step}") for step in ("build", "up", "test", "down")]
        self.assertEqual(order, sorted(order))


if __name__ == "__main__":
    unittest.main()
