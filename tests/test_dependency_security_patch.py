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
    "postgres_version": ("42.7.3", "42.7.12"),
    "spring_version": ("6.2.11", "6.2.19"),
    "spring_ldap_version": ("3.2.0", "3.2.8"),
    "spring_security_version": ("6.5.9", "6.5.11"),
    "spring_retry_version": ("2.0.11", "2.0.13"),
    "jackson_version": ("2.18.6", "2.18.11"),
    "tomcat_version": ("10.1.52", "10.1.62"),
    "json_org_version": ("20231013", "20260719"),
    # 4.1.137 needs netty-openssl-classes.patch: takserver-fig-core carries
    # its own copies of three io.netty.handler.ssl classes.
    "netty_version": ("4.1.130.Final", "4.1.137.Final"),
    "netty_handler_version": ("4.1.130.Final", "4.1.137.Final"),
    # 1.5.19 and later need logback-access-appender.patch.
    "logback_version": ("1.5.6", "1.5.34"),
    "guava_version": ("33.3.0-jre", "33.7.2-jre"),
    "httpcomponents_version": ("5.4.3", "5.6.3"),
    "antisamy_version": ("1.5.3", "1.7.5"),
}
# Libraries whose version is a date have no line to stay on.
DATED = {"json_org_version"}
# These publish fixes only in a newer minor release, so the minor moves.
# Every other pin keeps upstream's major.minor.
MINOR = {"commons_lang_version", "log4j_api_version", "guava_version", "httpcomponents_version", "antisamy_version"}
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
        self.assertRegex(dockerfile, r"COPY dependency-security-updates\.patch [^\n]*/tmp/")
        self.assertIn("apply --check /tmp/dependency-security-updates.patch", dockerfile)
        self.assertIn("!dependency-security-updates.patch", (DOCKER / ".dockerignore").read_text(encoding="utf-8"))
        self.assertIn("`dependency-security-updates.patch`", (DOCKER / "NOTICE.md").read_text(encoding="utf-8"))
        self.assertIn("`dependency-security-updates.patch`", (ROOT / "docs" / "licensing.md").read_text(encoding="utf-8"))


NETTY_PATCH = DOCKER / "netty-openssl-classes.patch"
FLOORS_PATCH = DOCKER / "transitive-library-floors.patch"
LOGBACK_PATCH = DOCKER / "logback-access-appender.patch"
NETTY_DIR = "src/takserver-fig-core/src/main/java/io/netty/handler/ssl/"


def files_in(patch):
    return re.findall(r"^diff --git a/(\S+) b/\S+$", patch.read_text(encoding="utf-8"), flags=re.M)


def changed_lines(patch, sign):
    return [line[1:] for line in patch.read_text(encoding="utf-8").splitlines()
            if line.startswith(sign) and not line.startswith(sign * 3)]


class CompanionPatchTests(unittest.TestCase):
    """Two raised libraries need a change to TAK's own source."""

    def test_the_netty_patch_touches_only_taks_three_copies(self):
        self.assertEqual(sorted(files_in(NETTY_PATCH)), sorted(
            NETTY_DIR + name for name in (
                "OpenSslServerContext.java",
                "ReferenceCountedOpenSslClientContext.java",
                "ReferenceCountedOpenSslEngine.java")))

    def test_the_netty_patch_keeps_every_change_tak_made(self):
        # TAK marks its own changes to these files with "TAKSERVER". The patch
        # carries Netty's changes in and must not take any of TAK's out.
        removed = [line for line in changed_lines(NETTY_PATCH, "-") if "TAKSERVER" in line]
        self.assertEqual(removed, [])
        # TAK's client context trusts the peer with checkClientTrusted, so no
        # host name is compared. A plain copy of Netty's file would restore
        # checkServerTrusted.
        added = "\n".join(changed_lines(NETTY_PATCH, "+"))
        self.assertNotIn("checkServerTrusted", added)

    def test_the_netty_patch_is_needed_only_because_netty_is_raised(self):
        self.assertEqual(EXPECTED["netty_version"][1], EXPECTED["netty_handler_version"][1])
        self.assertGreater(numbers(EXPECTED["netty_version"][1]), numbers("4.1.136.Final"))

    def test_the_logback_patch_only_scopes_the_access_log_wrapper(self):
        self.assertEqual(files_in(LOGBACK_PATCH), ["src/takserver-core/src/main/resources/logback-spring.xml"])
        self.assertEqual(changed_lines(LOGBACK_PATCH, "-"), [])
        added = [line.strip() for line in changed_lines(LOGBACK_PATCH, "+")]
        self.assertIn('<springProfile name="api">', added)
        self.assertIn("</springProfile>", added)
        # Nothing but the profile wrapper and a comment is added.
        elements = [line for line in added if line.startswith("<") and not line.startswith("<!--")]
        self.assertEqual(elements, ['<springProfile name="api">', "</springProfile>"])

    def test_both_apply_after_the_version_patch(self):
        dockerfile = (DOCKER / "Dockerfile").read_text(encoding="utf-8")
        version = dockerfile.index("apply --check /tmp/dependency-security-updates.patch")
        self.assertLess(version, dockerfile.index("apply --check /tmp/netty-openssl-classes.patch"))
        self.assertLess(version, dockerfile.index("apply --check /tmp/logback-access-appender.patch"))
        if not (UPSTREAM / SOURCE).is_file():
            self.skipTest("the upstream/takserver submodule is not checked out")
        for patch in (NETTY_PATCH, LOGBACK_PATCH):
            result = subprocess.run(["git", "-C", str(UPSTREAM), "apply", "--check", str(patch)],
                                    capture_output=True, text=True, check=False)
            self.assertEqual(result.returncode, 0, result.stderr)


class FederationHubTests(unittest.TestCase):
    """The hub builds from the same source and has to bundle the same versions."""

    def setUp(self):
        self.fedhub = ROOT / ".github" / "container-and-chart" / "fedhub"
        self.dockerfile = (self.fedhub / "Dockerfile").read_text(encoding="utf-8")

    def test_the_hub_build_applies_the_one_copy_of_the_patch(self):
        self.assertIn(
            "COPY --from=tak-build-support dependency-security-updates.patch netty-openssl-classes.patch"
            " transitive-library-floors.patch /tmp/",
            self.dockerfile,
        )
        self.assertIn("apply --check /tmp/dependency-security-updates.patch", self.dockerfile)
        self.assertFalse(list(self.fedhub.glob("*.patch")), "the hub must not carry its own copy")
        # Applied to the tagged checkout and before the build.
        self.assertLess(self.dockerfile.index("describe --exact-match HEAD"), self.dockerfile.index("apply --check"))
        self.assertLess(self.dockerfile.index("apply --check"), self.dockerfile.index("./gradlew --no-daemon"))

    def test_the_hub_build_checks_exactly_the_files_the_patch_changes(self):
        for path in (SOURCE, UNIT_TEST, *files_in(NETTY_PATCH), *files_in(FLOORS_PATCH)):
            self.assertIn(path, self.dockerfile)

    def test_the_hub_gets_the_netty_classes_patch_because_it_compiles_them(self):
        # federation-common depends on takserver-fig-core, where TAK keeps its
        # copies of three Netty classes. With Netty raised, the hub does not
        # compile without the patch that updates them.
        version = self.dockerfile.index("apply --check /tmp/dependency-security-updates.patch")
        netty = self.dockerfile.index("apply --check /tmp/netty-openssl-classes.patch")
        self.assertLess(version, netty)
        self.assertLess(netty, self.dockerfile.index("./gradlew --no-daemon"))
        self.assertIn("`netty-openssl-classes.patch`", (self.fedhub / "NOTICE.md").read_text(encoding="utf-8"))
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        self.assertEqual(workflow.count(".github/container-and-chart/docker/netty-openssl-classes.patch"), 2)

    def test_the_hub_gets_the_library_floors_because_the_override_covers_its_subprojects(self):
        netty = self.dockerfile.index("apply --check /tmp/netty-openssl-classes.patch")
        floors = self.dockerfile.index("apply --check /tmp/transitive-library-floors.patch")
        self.assertLess(netty, floors)
        self.assertLess(floors, self.dockerfile.index("./gradlew --no-daemon"))
        self.assertIn("`transitive-library-floors.patch`", (self.fedhub / "NOTICE.md").read_text(encoding="utf-8"))
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        self.assertEqual(workflow.count(".github/container-and-chart/docker/transitive-library-floors.patch"), 2)

    def test_the_hub_notice_and_the_ledger_say_so(self):
        self.assertIn("`dependency-security-updates.patch`", (self.fedhub / "NOTICE.md").read_text(encoding="utf-8"))
        self.assertIn("../fedhub/Dockerfile", (DOCKER / "PATCHES.md").read_text(encoding="utf-8"))

    def test_a_patch_change_rebuilds_the_hub_image(self):
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        self.assertEqual(workflow.count(".github/container-and-chart/docker/dependency-security-updates.patch"), 2)


class TransitiveFloorTests(unittest.TestCase):
    """Libraries no pin names are raised in build.gradle's version override."""

    def test_it_only_adds_floors_to_the_build_file(self):
        self.assertEqual(files_in(FLOORS_PATCH), ["src/build.gradle"])
        self.assertEqual(changed_lines(FLOORS_PATCH, "-"), [])
        added = "\n".join(changed_lines(FLOORS_PATCH, "+"))
        floors = dict(re.findall(r'^\s*"([\w.-]+:[\w.-]+)": "([\d.]+)",$', added, flags=re.M))
        self.assertEqual(floors, {
            "org.bouncycastle:bcprov-jdk15on": "1.70",
            "org.bouncycastle:bcpkix-jdk15on": "1.70",
            "junit:junit": "4.13.1",
        })

    def test_it_applies_after_the_version_patch(self):
        dockerfile = (DOCKER / "Dockerfile").read_text(encoding="utf-8")
        self.assertLess(dockerfile.index("apply --check /tmp/dependency-security-updates.patch"),
                        dockerfile.index("apply --check /tmp/transitive-library-floors.patch"))
        self.assertIn("!transitive-library-floors.patch", (DOCKER / ".dockerignore").read_text(encoding="utf-8"))
        if not (UPSTREAM / SOURCE).is_file():
            self.skipTest("the upstream/takserver submodule is not checked out")
        result = subprocess.run(["git", "-C", str(UPSTREAM), "apply", "--check", str(FLOORS_PATCH)],
                                capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
