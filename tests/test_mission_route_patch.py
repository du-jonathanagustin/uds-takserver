# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Three mission routes in TAK Server 5.7-RELEASE-14 are declared twice.

MissionApi maps a by-name handler and a by-guid handler to one path in three
places: adding a data feed to a mission, deleting a mission map layer, and
moving a mission layer. Spring cannot choose between them and answers every
request with "Ambiguous handler methods" and a 500.

The image patch gives each handler the path its sibling routes use. This checks
that the patch is only that, and that it leaves no duplicate behind.
"""

import re
import subprocess
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCKER = ROOT / ".github" / "container-and-chart" / "docker"
PATCH = DOCKER / "mission-route-paths.patch"
UPSTREAM = ROOT / "upstream" / "takserver"
SOURCE = "src/takserver-core/takserver-war/src/main/java/com/bbn/marti/sync/api/MissionApi.java"
MAPPING = re.compile(r'@RequestMapping\(value = "([^"]+)", method = RequestMethod\.([A-Z]+)\)')


def shapes(java):
    """Each route as (method, path with every variable reduced to {})."""
    return [(method, re.sub(r"\{[^}]+\}", "{}", path)) for path, method in MAPPING.findall(java)]


class MissionRoutePatchTests(unittest.TestCase):
    def setUp(self):
        self.patch = PATCH.read_text(encoding="utf-8")

    def test_the_patch_changes_three_path_strings_in_one_file(self):
        files = re.findall(r"^diff --git a/(\S+) b/\S+$", self.patch, flags=re.M)
        self.assertEqual(files, [SOURCE])
        removed = [line[1:].strip() for line in self.patch.splitlines() if line.startswith("-") and not line.startswith("---")]
        added = [line[1:].strip() for line in self.patch.splitlines() if line.startswith("+") and not line.startswith("+++")]
        self.assertEqual(len(removed), 3)
        self.assertEqual(len(added), 3)
        for before, after in zip(removed, added):
            old, new = MAPPING.fullmatch(before), MAPPING.fullmatch(after)
            self.assertIsNotNone(old, before)
            self.assertIsNotNone(new, after)
            # The HTTP method stays; only the path moves under or out of guid/.
            self.assertEqual(old.group(2), new.group(2))
            self.assertEqual(old.group(1).replace("/guid/", "/"), new.group(1).replace("/guid/", "/"))
            self.assertNotEqual(old.group(1), new.group(1))

    def test_each_new_path_matches_the_variable_it_names(self):
        added = [line[1:].strip() for line in self.patch.splitlines() if line.startswith("+") and not line.startswith("+++")]
        for line in added:
            path = MAPPING.fullmatch(line).group(1)
            with self.subTest(path=path):
                self.assertEqual("/guid/" in path, "{missionGuid" in path)
                self.assertEqual("/guid/" not in path, "{missionName" in path)

    def test_the_image_build_applies_it_and_checks_what_changed(self):
        dockerfile = (DOCKER / "Dockerfile").read_text(encoding="utf-8")
        self.assertIn("COPY mission-route-paths.patch /tmp/mission-route-paths.patch", dockerfile)
        self.assertIn("apply --check /tmp/mission-route-paths.patch", dockerfile)
        self.assertIn("git -C /src diff --name-only", dockerfile)
        self.assertIn(SOURCE, dockerfile)
        self.assertIn("!mission-route-paths.patch", (DOCKER / ".dockerignore").read_text(encoding="utf-8"))
        self.assertIn("`mission-route-paths.patch`", (ROOT / "docs" / "licensing.md").read_text(encoding="utf-8"))

    def test_the_patched_source_has_no_route_declared_twice(self):
        if not (UPSTREAM / SOURCE).is_file():
            self.skipTest("the upstream/takserver submodule is not checked out")
        before = subprocess.run(["git", "-C", str(UPSTREAM), "show", f"HEAD:{SOURCE}"],
                                capture_output=True, text=True, check=True).stdout
        duplicated = sorted(shape for shape, count in Counter(shapes(before)).items() if count > 1)
        self.assertEqual(duplicated, [
            ("DELETE", "/missions/{}/maplayers/{}"),
            ("POST", "/missions/{}/feed"),
            ("PUT", "/missions/guid/{}/layers/{}/position"),
        ])
        after = before
        removed = [line[1:] for line in self.patch.splitlines() if line.startswith("-") and not line.startswith("---")]
        added = [line[1:] for line in self.patch.splitlines() if line.startswith("+") and not line.startswith("+++")]
        # The same substitution the patch makes, against the pinned commit and
        # not the working tree, which a local build may already have patched.
        for old, new in zip(removed, added):
            self.assertEqual(after.count(old), 1)
            after = after.replace(old, new)
        self.assertEqual([shape for shape, count in Counter(shapes(after)).items() if count > 1], [])


if __name__ == "__main__":
    unittest.main()
