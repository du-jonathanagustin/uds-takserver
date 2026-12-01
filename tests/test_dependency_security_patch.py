# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The image raises library versions that upstream pins and scanners flag.

TAK Server 5.7-RELEASE-14 pins its libraries in src/gradle.properties. The
image scan reports vulnerabilities in several of them that a later release of
the same line fixes. dependency-security-updates.patch moves those pins.

This checks that the patch is only that: version numbers in that file, each one
moving forward and all but two staying on the major.minor line upstream chose,
plus one change to a unit test that the newer Tomcat requires.
"""

import re
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCKER = ROOT / ".github" / "container-and-chart" / "docker"
PATCH = DOCKER / "dependency-security-updates.patch"
UPSTREAM = ROOT / "upstream" / "takserver"
SOURCE = "src/gradle.properties"
# Tomcat 10.1.54 gave HttpServlet a field of type Object. Mockito's
# @InjectMocks then finds four mocks that fit it and gives up, so this upstream
# unit test, which the image build runs, sets the servlet's fields itself.
UNIT_TEST = "src/takserver-core/src/test/java/tak/server/KMLMissionServletTests.java"

# property: (upstream's pin, the image's pin). A change here is a change to
# what ships, so the patch and this table move together.
EXPECTED = {
    "commons_lang_version": ("3.12.0", "3.18.0"),
    "log4j_api_version": ("2.23.1", "2.25.5"),
    "postgres_version": ("42.7.3", "42.7.11"),
    "spring_version": ("6.2.11", "6.2.19"),
    "spring_ldap_version": ("3.2.0", "3.2.8"),
    "spring_security_version": ("6.5.9", "6.5.11"),
    "spring_retry_version": ("2.0.11", "2.0.13"),
    "jackson_version": ("2.18.6", "2.18.11"),
    "tomcat_version": ("10.1.52", "10.1.62"),
    "json_org_version": ("20231013", "20260719"),
    # 4.1.137 does not compile: takserver-fig-core carries its own copies of
    # three io.netty.handler.ssl classes that use internals 4.1.137 changed.
    "netty_version": ("4.1.130.Final", "4.1.136.Final"),
    "netty_handler_version": ("4.1.130.Final", "4.1.136.Final"),
}
# Not raised, on purpose: logback_version. With Logback 1.5.34 the server does
# not start: its logging configuration has an async appender with nothing
# attached, which that release reports as an error and Spring Boot treats as
# fatal. The build resolves Logback 1.5.18 either way.
NOT_RAISED = {"logback_version"}
# Libraries whose version is a date have no line to stay on.
DATED = {"json_org_version"}
# These two publish fixes only in a newer minor release, so the minor moves.
# Every other pin keeps upstream's major.minor.
MINOR = {"commons_lang_version", "log4j_api_version"}
LINE = re.compile(r"^([-+])([a-z0-9_]+)[ \t]*=[ \t]*(\S+)[ \t]*$")


def numbers(version):
    return [int(part) for part in re.findall(r"\d+", version)]


class DependencySecurityPatchTests(unittest.TestCase):
    def setUp(self):
        self.patch = PATCH.read_text(encoding="utf-8")
        self.sections = {}
        for section in re.split(r"^(?=diff --git )", self.patch, flags=re.M):
            match = re.match(r"diff --git a/(\S+) b/\S+\n", section)
            if match:
                self.sections[match.group(1)] = section
        self.removed, self.added = {}, {}
        for line in self.sections.get(SOURCE, "").splitlines():
            if line.startswith(("---", "+++")) or not line.startswith(("-", "+")):
                continue
            match = LINE.match(line)
            self.assertIsNotNone(match, f"not a version line: {line!r}")
            target = self.removed if match.group(1) == "-" else self.added
            self.assertNotIn(match.group(2), target)
            target[match.group(2)] = match.group(3)

    def test_the_patch_touches_the_version_file_and_one_unit_test(self):
        self.assertEqual(sorted(self.sections), sorted([SOURCE, UNIT_TEST]))
        self.assertIn("/src/test/", UNIT_TEST)

    def test_the_unit_test_change_only_replaces_mock_injection(self):
        section = self.sections[UNIT_TEST]
        removed = [line[1:].strip() for line in section.splitlines() if line.startswith("-") and not line.startswith("---")]
        self.assertEqual(sorted(filter(None, removed)), ["@InjectMocks", "import org.mockito.InjectMocks;"])
        added = "\n".join(line[1:] for line in section.splitlines() if line.startswith("+") and not line.startswith("+++"))
        self.assertIn("missionServlet = new MissionKMLServlet();", added)
        # No test is removed, skipped or loosened.
        for word in ("@Ignore", "@Disabled", "assume", "assert"):
            self.assertNotIn(word, added)

    def test_the_patch_changes_exactly_the_listed_pins(self):
        self.assertEqual(self.removed, {name: old for name, (old, _) in EXPECTED.items()})
        self.assertEqual(self.added, {name: new for name, (_, new) in EXPECTED.items()})

    def test_pins_that_break_the_server_stay_out(self):
        self.assertFalse(NOT_RAISED & set(self.added))
        self.assertFalse(NOT_RAISED & set(EXPECTED))

    def test_every_pin_moves_forward_on_the_same_line(self):
        for name, (old, new) in EXPECTED.items():
            with self.subTest(name=name):
                self.assertGreater(numbers(new), numbers(old))
                if name not in DATED:
                    kept = 1 if name in MINOR else 2
                    self.assertEqual(numbers(new)[:kept], numbers(old)[:kept], "the release line must not change")
                # A qualifier such as .Final stays as upstream wrote it.
                self.assertEqual(re.sub(r"[\d.]", "", new), re.sub(r"[\d.]", "", old))

    def test_the_patch_applies_to_the_pinned_upstream_source(self):
        if not (UPSTREAM / SOURCE).is_file():
            self.skipTest("the upstream/takserver submodule is not checked out")
        result = subprocess.run(
            ["git", "-C", str(UPSTREAM), "apply", "--check", str(PATCH)],
            capture_output=True, text=True, check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_the_image_build_applies_it_and_names_it(self):
        dockerfile = (DOCKER / "Dockerfile").read_text(encoding="utf-8")
        self.assertIn("COPY dependency-security-updates.patch /tmp/dependency-security-updates.patch", dockerfile)
        self.assertIn("apply --check /tmp/dependency-security-updates.patch", dockerfile)
        self.assertIn("!dependency-security-updates.patch", (DOCKER / ".dockerignore").read_text(encoding="utf-8"))
        self.assertIn("`dependency-security-updates.patch`", (DOCKER / "NOTICE.md").read_text(encoding="utf-8"))
        self.assertIn("`dependency-security-updates.patch`", (ROOT / "docs" / "licensing.md").read_text(encoding="utf-8"))


class FederationHubTests(unittest.TestCase):
    """The hub builds from the same source and has to bundle the same versions."""

    def setUp(self):
        self.fedhub = ROOT / ".github" / "container-and-chart" / "fedhub"
        self.dockerfile = (self.fedhub / "Dockerfile").read_text(encoding="utf-8")

    def test_the_hub_build_applies_the_one_copy_of_the_patch(self):
        self.assertIn(
            "COPY --from=tak-build-support dependency-security-updates.patch /tmp/dependency-security-updates.patch",
            self.dockerfile,
        )
        self.assertIn("apply --check /tmp/dependency-security-updates.patch", self.dockerfile)
        self.assertFalse(list(self.fedhub.glob("*.patch")), "the hub must not carry its own copy")
        # Applied to the tagged checkout and before the build.
        self.assertLess(self.dockerfile.index("describe --exact-match HEAD"), self.dockerfile.index("apply --check"))
        self.assertLess(self.dockerfile.index("apply --check"), self.dockerfile.index("./gradlew --no-daemon"))

    def test_the_hub_build_checks_exactly_the_files_the_patch_changes(self):
        for path in (SOURCE, UNIT_TEST):
            self.assertIn(path, self.dockerfile)

    def test_the_hub_notice_and_the_ledger_say_so(self):
        self.assertIn("`dependency-security-updates.patch`", (self.fedhub / "NOTICE.md").read_text(encoding="utf-8"))
        self.assertIn("../fedhub/Dockerfile", (DOCKER / "PATCHES.md").read_text(encoding="utf-8"))

    def test_a_patch_change_rebuilds_the_hub_image(self):
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        self.assertEqual(workflow.count(".github/container-and-chart/docker/dependency-security-updates.patch"), 2)


if __name__ == "__main__":
    unittest.main()
