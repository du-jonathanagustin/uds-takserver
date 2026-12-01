# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""CloudTAK's npm library overrides are recorded, verified, and same-major."""

import json
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CLOUDTAK = ROOT / ".github" / "container-and-chart" / "cloudtak"
OVERRIDES = CLOUDTAK / "dependency-overrides.json"
SCRIPT = CLOUDTAK / "apply-overrides.mjs"
ROW = re.compile(r"^\| (`[^|]+`) \| (\S+) \| (\S+) \| (.+?) \| (.+?) \|$", re.M)


def flat(overrides):
    """{'node-forge': '1.4.3', 'request > qs': '6.14.1', ...}"""
    result = {}
    for name, value in overrides.items():
        if isinstance(value, str):
            result[name] = value
        else:
            for child, version in value.items():
                result[f"{name} > {child}"] = version
    return result


class OverrideLedgerTests(unittest.TestCase):
    def setUp(self):
        self.overrides = flat(json.loads(OVERRIDES.read_text(encoding="utf-8")))
        ledger = (CLOUDTAK / "PATCHES.md").read_text(encoding="utf-8")
        table = ledger[ledger.index("## Library versions"):ledger.index("## Not changed")]
        self.rows = {
            " > ".join(re.findall(r"`([^`]+)`", label)): (old, new, why, remove)
            for label, old, new, why, remove in ROW.findall(table)
        }

    def test_every_entry_has_a_row_and_every_row_an_entry(self):
        self.assertTrue(self.overrides)
        self.assertEqual(sorted(self.rows), sorted(self.overrides))

    def test_each_row_gives_the_version_the_file_installs(self):
        for name, version in self.overrides.items():
            with self.subTest(name=name):
                self.assertEqual(self.rows[name][1], version)

    def test_each_entry_moves_forward_on_the_same_major(self):
        for name, (old, new, why, remove) in self.rows.items():
            with self.subTest(name=name):
                before = [int(part) for part in old.split(".")]
                after = [int(part) for part in new.split(".")]
                self.assertGreater(after, before)
                self.assertEqual(after[0], before[0])
                self.assertGreater(len(why), 15)
                self.assertGreater(len(remove), 15)

    def test_the_build_applies_and_verifies_before_the_prune(self):
        dockerfile = (CLOUDTAK / "Dockerfile").read_text(encoding="utf-8")
        apply = dockerfile.index("apply-overrides.mjs apply")
        install = dockerfile.index("npm install --omit=dev --ignore-scripts")
        verify = dockerfile.index("apply-overrides.mjs verify")
        prune = dockerfile.index("RUN npm prune --omit=dev")
        self.assertLess(apply, install)
        self.assertLess(install, verify)
        self.assertLess(verify, prune)
        self.assertIn("`dependency-overrides.json`", (CLOUDTAK / "NOTICE.md").read_text(encoding="utf-8"))


class VerifyTests(unittest.TestCase):
    """verify must fail when npm did not do what the file says."""

    def run_script(self, mode, lock, overrides, manifest=None):
        with tempfile.TemporaryDirectory() as tmp:
            api = Path(tmp)
            (api / "package.json").write_text(json.dumps(manifest or {"name": "api"}), encoding="utf-8")
            (api / "package-lock.json").write_text(json.dumps({"packages": lock}), encoding="utf-8")
            (api / "overrides.json").write_text(json.dumps(overrides), encoding="utf-8")
            result = subprocess.run(
                ["node", str(SCRIPT), mode, str(api), str(api / "overrides.json")],
                capture_output=True, text=True, check=False,
            )
            return result, json.loads((api / "package.json").read_text(encoding="utf-8"))

    LOCK = {
        "node_modules/a": {"version": "1.2.3"},
        "node_modules/p/node_modules/b": {"version": "2.0.1"},
        "node_modules/c": {"version": "3.0.0"},
    }

    def test_matching_tree_passes(self):
        result, _ = self.run_script("verify", self.LOCK, {"a": "1.2.3", "p": {"b": "2.0.1"}, "q": {"c": "3.0.0"}})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("3 installed copies", result.stdout)

    def test_wrong_version_fails(self):
        result, _ = self.run_script("verify", self.LOCK, {"a": "1.2.4"})
        self.assertEqual(result.returncode, 1)
        self.assertIn("is 1.2.3, expected 1.2.4", result.stderr)

    def test_second_copy_at_an_old_version_fails(self):
        lock = {**self.LOCK, "node_modules/z/node_modules/a": {"version": "1.0.0"}}
        result, _ = self.run_script("verify", lock, {"a": "1.2.3"})
        self.assertEqual(result.returncode, 1)
        self.assertIn("node_modules/z/node_modules/a is 1.0.0", result.stderr)

    def test_entry_for_a_library_that_is_not_installed_fails(self):
        result, _ = self.run_script("verify", self.LOCK, {"missing": "1.0.0"})
        self.assertEqual(result.returncode, 1)
        self.assertIn("not installed", result.stderr)

    def test_apply_drops_a_parents_own_copy_when_the_shared_one_is_the_target(self):
        # npm keeps request's own qs, marked invalid, when the shared qs is
        # already the version asked for. apply removes that one entry.
        lock = {
            "node_modules/qs": {"version": "6.16.1"},
            "node_modules/request/node_modules/qs": {"version": "6.5.5"},
            "node_modules/other/node_modules/qs": {"version": "6.5.5"},
        }
        with tempfile.TemporaryDirectory() as tmp:
            api = Path(tmp)
            (api / "package.json").write_text(json.dumps({"name": "api"}), encoding="utf-8")
            (api / "package-lock.json").write_text(json.dumps({"packages": lock}), encoding="utf-8")
            (api / "overrides.json").write_text(json.dumps({"request": {"qs": "6.16.1"}}), encoding="utf-8")
            nested = api / "node_modules/request/node_modules/qs"
            nested.mkdir(parents=True)
            (nested / "package.json").write_text("{}", encoding="utf-8")
            result = subprocess.run(
                ["node", str(SCRIPT), "apply", str(api), str(api / "overrides.json")],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            after = json.loads((api / "package-lock.json").read_text(encoding="utf-8"))["packages"]
            self.assertEqual(sorted(after), ["node_modules/other/node_modules/qs", "node_modules/qs"])
            self.assertFalse(nested.exists())
            verify = subprocess.run(
                ["node", str(SCRIPT), "verify", str(api), str(api / "overrides.json")],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(verify.returncode, 0, verify.stderr)

    def test_apply_writes_overrides_and_refuses_to_replace_upstreams(self):
        result, manifest = self.run_script("apply", {}, {"a": "1.2.3"})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(manifest["overrides"], {"a": "1.2.3"})
        result, manifest = self.run_script("apply", {}, {"a": "1.2.3"}, {"name": "api", "overrides": {"x": "1"}})
        self.assertEqual(result.returncode, 1)
        self.assertEqual(manifest["overrides"], {"x": "1"})


if __name__ == "__main__":
    unittest.main()
