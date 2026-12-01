# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Per-package dpkg records follow what dpkg says is installed."""

import importlib.util
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / ".github/container-and-chart/docker/dpkg-status-sync.py"
SPEC = importlib.util.spec_from_file_location("dpkg_status_sync", SCRIPT)
sync = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(sync)

STATUS = """Package: libc6
Status: install ok installed
Priority: optional
Architecture: amd64
Version: 2.41-12+deb13u5+dhi1
Description: GNU C Library
 Shared libraries.

Package: bash
Status: install ok installed
Version: 5.2.37-2
Description: shell

Package: removed-thing
Status: deinstall ok config-files
Version: 9.9

Package: curl
Status: install ok installed
Version: 8.14.1-2
"""

RECORDS = {
    "libc6": "Package: libc6\nVersion: 2.41-12+deb13u4+dhi1\nArchitecture: amd64\n",
    "bash": "Package: bash\nVersion: 5.2.37-2\n",
    "removed-thing": "Package: removed-thing\nVersion: 1.0\n",
    "not-in-status": "Package: not-in-status\nVersion: 1.0\n",
}


class StaleTests(unittest.TestCase):
    def test_only_a_record_with_another_version_is_rewritten(self):
        changed = sync.stale(STATUS, RECORDS)
        self.assertEqual(list(changed), ["libc6"])
        text, name, was, now = changed["libc6"]
        self.assertEqual((name, was, now), ("libc6", "2.41-12+deb13u4+dhi1", "2.41-12+deb13u5+dhi1"))

    def test_the_new_record_is_dpkgs_paragraph_without_the_status_field(self):
        text = sync.stale(STATUS, RECORDS)["libc6"][0]
        self.assertEqual(
            text,
            "Package: libc6\nPriority: optional\nArchitecture: amd64\n"
            "Version: 2.41-12+deb13u5+dhi1\nDescription: GNU C Library\n Shared libraries.\n",
        )

    def test_a_package_dpkg_does_not_have_installed_is_left_alone(self):
        changed = sync.stale(STATUS, RECORDS)
        self.assertNotIn("removed-thing", changed)
        self.assertNotIn("not-in-status", changed)

    def test_a_package_with_no_record_gets_none(self):
        self.assertNotIn("curl", sync.stale(STATUS, RECORDS))


class CommandTests(unittest.TestCase):
    def test_writes_only_changed_records_and_skips_side_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "status").write_text(STATUS, encoding="utf-8")
            records = root / "status.d"
            records.mkdir()
            for name, text in RECORDS.items():
                (records / name).write_text(text, encoding="utf-8")
            (records / "libc6.md5sums").write_text("abc  usr/lib/libc.so.6\n", encoding="utf-8")
            result = subprocess.run(
                [sys.executable, str(SCRIPT), str(root / "status"), str(records), str(root / "out")],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout, "libc6: 2.41-12+deb13u4+dhi1 -> 2.41-12+deb13u5+dhi1\n")
            self.assertEqual([path.name for path in (root / "out").iterdir()], ["libc6"])

    def test_nothing_stale_prints_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "status").write_text(STATUS, encoding="utf-8")
            (root / "status.d").mkdir()
            (root / "status.d" / "bash").write_text(RECORDS["bash"], encoding="utf-8")
            result = subprocess.run(
                [sys.executable, str(SCRIPT), str(root / "status"), str(root / "status.d"), str(root / "out")],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual((result.returncode, result.stdout), (0, ""))


class PatchScriptTests(unittest.TestCase):
    def setUp(self):
        self.script = (ROOT / ".github/scripts/copa-patch.sh").read_text(encoding="utf-8")

    def test_records_are_synced_for_every_image_before_the_second_scan(self):
        loop = self.script[self.script.index('for image in "$@"; do'):]
        self.assertLess(loop.index("apply_patch"), loop.index('sync_status_records "${image}"'))
        self.assertLess(loop.index('sync_status_records "${image}"'), loop.index('after_report='))
        # Not inside the "nothing to patch" early exit.
        self.assertLess(loop.index('sync_status_records "${image}"'), loop.index("continue"))

    def test_the_sync_script_is_part_of_the_image_key(self):
        # build.sh --tag keys the images on the git tree of the build
        # directory. Kept there, a change to the sync rebuilds the images.
        self.assertEqual(SCRIPT.parent, ROOT / ".github/container-and-chart/docker")
        self.assertIn("../container-and-chart/docker/dpkg-status-sync.py", self.script)
        ignore = (SCRIPT.parent / ".dockerignore").read_text(encoding="utf-8")
        self.assertEqual(ignore.splitlines()[0], "*")
        self.assertNotIn("dpkg-status-sync.py", ignore)

    def test_a_patch_that_changes_nothing_fails_the_build(self):
        self.assertIn('if [[ "${after}" -ge "${before}" ]]; then', self.script)
        self.assertIn("::error::Copa left", self.script)


if __name__ == "__main__":
    unittest.main()
