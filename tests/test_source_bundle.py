# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""The release source bundle: one archive per component and a manifest."""

import hashlib
import importlib.util
import io
import json
import shutil
import subprocess
import tarfile
import tempfile
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("source_bundle", ROOT / ".github/scripts/source-bundle.py")
bundle = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(bundle)


def git(path, *arguments):
    subprocess.run(["git", "-C", str(path), "-c", "user.name=t", "-c", "user.email=t@example.com",
                    "-c", "commit.gpgsign=false", *arguments], check=True, capture_output=True)


def repository(path, files):
    path.mkdir(parents=True)
    git(path, "init", "-q")
    for name, text in files.items():
        (path / name).write_text(text, encoding="utf-8")
    git(path, "add", "-A")
    git(path, "commit", "-q", "-m", "one")


class SourceBundleTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name) / "root"
        modules = "".join(
            f'[submodule "{path}"]\n\tpath = {path}\n\turl = https://example.com/{path.split("/")[1]}.git\n'
            for path in (*bundle.SUBMODULES, "upstream/takx"))
        repository(self.root, {".gitmodules": modules, "README.md": "root\n"})
        for path in bundle.SUBMODULES:
            files = {"LICENSE": path + "\n"}
            if path.endswith("atak-civ"):
                files[".gitattributes"] = "*.tar.gz filter=lfs diff=lfs merge=lfs -text\n"
            repository(self.root / path, files)
        self.output = Path(self.directory.name) / "out"

    def tearDown(self):
        self.directory.cleanup()

    def build(self):
        return bundle.build(self.root, self.output, "1.2.3", "https://example.com/uds-takserver")

    def test_one_archive_per_component_and_a_manifest(self):
        manifest = self.build()
        names = [entry["name"] for entry in manifest["components"]]
        self.assertEqual(names, ["uds-takserver", "takserver", "cloudtak", "atak-civ"])
        self.assertEqual(sorted(path.name for path in self.output.iterdir()), sorted(
            [f"takserver-1.2.3-source-{name}.tar.gz" for name in names]
            + ["takserver-1.2.3-source-manifest.json"]))
        written = json.loads((self.output / "takserver-1.2.3-source-manifest.json").read_text())
        self.assertEqual(written, manifest)
        self.assertEqual(manifest["release"], "v1.2.3")

    def test_manifest_records_commit_tree_and_checksum(self):
        for entry in self.build()["components"]:
            with self.subTest(component=entry["name"]):
                path = self.root if entry["name"] == "uds-takserver" else self.root / "upstream" / entry["name"]
                self.assertEqual(entry["commit"], bundle.git(path, "rev-parse", "HEAD"))
                self.assertEqual(entry["tree"], bundle.git(path, "rev-parse", "HEAD^{tree}"))
                data = (self.output / entry["file"]).read_bytes()
                self.assertEqual(entry["sha256"], hashlib.sha256(data).hexdigest())
                self.assertEqual(entry["bytes"], len(data))
                with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
                    prefix = f"{entry['name']}-{entry['commit'][:12]}"
                    names = tar.getnames()
                    self.assertTrue(all(name == prefix or name.startswith(prefix + "/") for name in names))
                    self.assertIn(prefix + "/LICENSE" if entry["name"] != "uds-takserver"
                                  else prefix + "/README.md", names)

    def test_sources_come_from_gitmodules(self):
        sources = {entry["name"]: entry["source"] for entry in self.build()["components"]}
        self.assertEqual(sources["takserver"], "https://example.com/takserver")
        self.assertEqual(sources["uds-takserver"], "https://example.com/uds-takserver")

    def test_only_lfs_components_carry_the_lfs_note(self):
        notes = {entry["name"]: entry.get("note") for entry in self.build()["components"]}
        self.assertEqual(notes["atak-civ"], bundle.LFS_NOTE)
        self.assertIsNone(notes["takserver"])

    def test_archives_are_the_same_on_every_run(self):
        first = {entry["file"]: entry["sha256"] for entry in self.build()["components"]}
        second = {entry["file"]: entry["sha256"] for entry in self.build()["components"]}
        self.assertEqual(first, second)

    def test_asset_names_end_with_the_manifest(self):
        names = bundle.asset_names("1.2.3")
        self.assertEqual(names[-1], "takserver-1.2.3-source-manifest.json")
        self.assertEqual(len(names), len(bundle.SUBMODULES) + 2)
        self.build()
        self.assertEqual(sorted(names), sorted(path.name for path in self.output.iterdir()))

    def test_a_missing_submodule_checkout_stops_the_build(self):
        shutil.rmtree(self.root / "upstream/cloudtak")
        with self.assertRaisesRegex(SystemExit, "upstream/cloudtak is not checked out"):
            self.build()

    def test_an_invalid_version_stops_the_build(self):
        with self.assertRaisesRegex(SystemExit, "invalid version"):
            bundle.build(self.root, self.output, "v1.2.3", "https://example.com/x")


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.text = (ROOT / ".github/workflows/source-bundle.yaml").read_text(encoding="utf-8")
        self.workflow = yaml.safe_load(self.text)

    def test_runs_after_release_please_and_on_request_only(self):
        triggers = self.workflow[True]
        self.assertEqual(sorted(triggers), ["workflow_dispatch", "workflow_run"])
        self.assertEqual(triggers["workflow_run"]["workflows"], ["Release Please"])

    def test_release_please_does_not_wait_on_it(self):
        # The strict scan requires the Release Please run to succeed, so this
        # workflow must not be a job of it.
        release = (ROOT / ".github/workflows/release-please.yaml").read_text(encoding="utf-8")
        self.assertNotIn("source-bundle", release)

    def test_one_lock_covers_manual_and_automatic_runs(self):
        self.assertEqual(self.workflow["concurrency"], {"group": "source-bundle", "cancel-in-progress": False})

    def test_skip_needs_every_asset_and_upload_ends_with_the_manifest(self):
        steps = {step["name"]: step for step in self.workflow["jobs"]["bundle"]["steps"]}
        find = steps["Find the release"]["run"]
        self.assertIn("--print-assets", find)
        self.assertIn('grep -qxF "${name}" <<< "${present}" || build=true', find)
        upload = steps["Attach the archives to the release"]["run"]
        self.assertIn("--print-assets", upload)
        self.assertNotIn("/source/*", upload)
        names = [step["name"] for step in self.workflow["jobs"]["bundle"]["steps"]]
        self.assertLess(names.index("Check out the bundle script"), names.index("Find the release"))

    def test_lfs_objects_are_not_fetched(self):
        self.assertIn("GIT_LFS_SKIP_SMUDGE: \"1\"", self.text)
        self.assertNotIn("lfs pull", self.text)


if __name__ == "__main__":
    unittest.main()
