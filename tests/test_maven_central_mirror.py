# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The image builds read Maven Central through Google's mirror first.

Maven Central rate-limits shared CI runners. Three image builds failed on one
day before compiling anything, each with "429 Too Many Requests" on the first
plugin POM. A Gradle init script now puts the mirror ahead of the repositories
the TAK build declares and leaves those in place as the fallback.
"""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCKER = ROOT / ".github" / "container-and-chart" / "docker"
FEDHUB = ROOT / ".github" / "container-and-chart" / "fedhub"
SCRIPT = DOCKER / "maven-central-mirror.init.gradle"
FLAG = "--init-script /opt/maven-central-mirror.init.gradle"


class MavenCentralMirrorTests(unittest.TestCase):
    def setUp(self):
        self.script = SCRIPT.read_text(encoding="utf-8")

    def test_the_mirror_is_added_first_and_nothing_is_removed(self):
        self.assertIn("https://maven-central.storage-download.googleapis.com/maven2/", self.script)
        self.assertIn("repos.addFirst(mirror)", self.script)
        # The build's own repositories are the fallback, so none may be dropped
        # or pointed somewhere else.
        for removal in ("repos.clear()", ".url =", "repos.removeAll"):
            self.assertNotIn(removal, self.script)

    def test_the_plugin_portal_default_is_kept(self):
        # Adding any plugin repository turns off Gradle's implicit plugin
        # portal. Without this the build cannot find com.github.node-gradle.node.
        self.assertIn("def hadNone = repos.isEmpty()", self.script)
        self.assertIn("repos.gradlePluginPortal()", self.script)
        self.assertLess(self.script.index("def hadNone"), self.script.index("mirrorFirst(repos)\n    if (hadNone)"))

    def test_it_covers_plugins_build_scripts_and_projects(self):
        self.assertIn("settings.pluginManagement.repositories", self.script)
        self.assertIn("buildscript { mirrorFirst(repositories) }", self.script)
        self.assertIn("    mirrorFirst(repositories)\n}", self.script)

    def test_both_image_builds_pass_it_to_gradle(self):
        server = (DOCKER / "Dockerfile").read_text(encoding="utf-8")
        self.assertIn("COPY maven-central-mirror.init.gradle /opt/maven-central-mirror.init.gradle", server)
        self.assertIn(f"./gradlew --no-daemon {FLAG} bootWar", server)
        self.assertIn("!maven-central-mirror.init.gradle", (DOCKER / ".dockerignore").read_text(encoding="utf-8"))

        hub = (FEDHUB / "Dockerfile").read_text(encoding="utf-8")
        self.assertIn("COPY --from=tak-build-support maven-central-mirror.init.gradle /opt/", hub)
        self.assertIn(f"./gradlew --no-daemon {FLAG} -x test", hub)
        bake = (FEDHUB / "docker-bake.hcl").read_text(encoding="utf-8")
        self.assertIn('tak-build-support = ".github/container-and-chart/docker"', bake)

    def test_every_gradle_run_in_the_two_dockerfiles_uses_it(self):
        for dockerfile in (DOCKER / "Dockerfile", FEDHUB / "Dockerfile"):
            text = dockerfile.read_text(encoding="utf-8")
            runs = [line for line in text.splitlines() if "./gradlew" in line]
            self.assertTrue(runs, dockerfile)
            for line in runs:
                self.assertIn(FLAG, line, f"{dockerfile.name}: {line.strip()}")

    def test_a_change_to_the_script_rebuilds_the_hub_image_in_ci(self):
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        self.assertIn(".github/container-and-chart/docker/maven-central-mirror.init.gradle", workflow)


if __name__ == "__main__":
    unittest.main()
