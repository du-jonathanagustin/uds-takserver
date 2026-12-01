# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Every patch to the TAK Server source is recorded, and every record is real."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCKER = ROOT / ".github" / "container-and-chart" / "docker"
LEDGER = DOCKER / "PATCHES.md"
ROW = re.compile(r"^\| `([^`]+\.patch)` \| (.+?) \| (.+?) \| (.+?) \|$", re.M)


class PatchLedgerTests(unittest.TestCase):
    def setUp(self):
        self.rows = {name: (files, why, remove) for name, files, why, remove in ROW.findall(LEDGER.read_text(encoding="utf-8"))}
        self.patches = {path.name: path.read_text(encoding="utf-8") for path in DOCKER.glob("*.patch")}

    def test_every_patch_file_has_a_row_and_every_row_a_file(self):
        self.assertTrue(self.patches)
        self.assertEqual(sorted(self.rows), sorted(self.patches))

    def test_each_row_names_the_files_its_patch_changes(self):
        for name, patch in self.patches.items():
            changed = sorted(Path(path).name for path in re.findall(r"^diff --git a/(\S+) b/\S+$", patch, flags=re.M))
            listed = sorted(re.findall(r"`([^`]+)`", self.rows[name][0]))
            with self.subTest(patch=name):
                self.assertEqual(listed, changed)

    def test_each_row_says_why_and_when_to_remove_it(self):
        for name, (_, why, remove) in self.rows.items():
            with self.subTest(patch=name):
                self.assertGreater(len(why), 20)
                self.assertGreater(len(remove), 20)

    def test_the_build_applies_every_patch_and_ships_none_unlisted(self):
        dockerfile = (DOCKER / "Dockerfile").read_text(encoding="utf-8")
        ignore = (DOCKER / ".dockerignore").read_text(encoding="utf-8")
        notice = (DOCKER / "NOTICE.md").read_text(encoding="utf-8")
        for name in self.patches:
            with self.subTest(patch=name):
                self.assertIn(f"apply --check /tmp/{name}", dockerfile)
                self.assertIn(f"!{name}", ignore)
                self.assertIn(f"`{name}`", notice)
        self.assertEqual(sorted(re.findall(r"apply --check /tmp/(\S+\.patch)", dockerfile)), sorted(self.patches))


if __name__ == "__main__":
    unittest.main()
