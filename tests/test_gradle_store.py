# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""The Gradle dependency store script, run against a stand-in for oras."""

import os
import subprocess
import tarfile
import tempfile
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / ".github/scripts/gradle-store.sh"

# Keeps one "registry" as a directory: push copies the file in, pull copies it
# out, and manifest fetch succeeds only when the tag was pushed.
FAKE_ORAS = r"""#!/usr/bin/env bash
set -euo pipefail
command="$1"; shift
store="${FAKE_REGISTRY:?}"
output=""; reference=""; files=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --output) output="$2"; shift 2 ;;
    --artifact-type) shift 2 ;;
    --plain-http) shift ;;
    manifest) shift ;;
    fetch) shift ;;
    *) if [[ -z "${reference}" ]]; then reference="$1"; else files+=("$1"); fi; shift ;;
  esac
done
key="${store}/$(printf '%s' "${reference}" | tr '/:' '__')"
case "${command}" in
  push) mkdir -p "${key}"; cp "${files[0]%%:*}" "${key}/" ;;
  pull) [[ -d "${key}" ]] || { echo "not found" >&2; exit 1; }; cp "${key}"/* "${output}/" ;;
  manifest) [[ -d "${key}" ]] ;;
esac
"""


class GradleStoreTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)
        oras = self.root / "oras"
        oras.write_text(FAKE_ORAS, encoding="utf-8")
        oras.chmod(0o755)
        (self.root / "registry").mkdir()
        self.env = dict(os.environ, ORAS=str(oras), FAKE_REGISTRY=str(self.root / "registry"),
                        STORE_REF="registry.example/o/r/takserver-gradle-store:abc-amd64")
        self.home = self.root / "home"
        files = self.home / "caches/modules-2/files-2.1/g/a/1"
        files.mkdir(parents=True)
        (files / "a.jar").write_text("jar", encoding="utf-8")
        (self.home / "caches/modules-2/modules-2.lock").write_text("lock", encoding="utf-8")
        (self.home / "caches/gc.properties").write_text("gc", encoding="utf-8")

    def tearDown(self):
        self.directory.cleanup()

    def run_script(self, *arguments, env=None):
        return subprocess.run(["bash", str(SCRIPT), *arguments], env=env or self.env,
                              text=True, capture_output=True, check=False)

    def test_a_missing_store_leaves_a_cold_home_and_succeeds(self):
        result = self.run_script("pull", str(self.root / "new"))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("this build fetches from Maven", result.stdout)
        self.assertFalse((self.root / "new/caches").exists())

    def test_push_then_pull_restores_the_dependencies_without_lock_files(self):
        self.assertEqual(self.run_script("push", str(self.home)).returncode, 0)
        result = self.run_script("pull", str(self.root / "new"))
        self.assertEqual(result.returncode, 0, result.stderr)
        restored = sorted(str(path.relative_to(self.root / "new"))
                          for path in (self.root / "new").rglob("*") if path.is_file())
        self.assertEqual(restored, ["caches/modules-2/files-2.1/g/a/1/a.jar"])

    def test_truncated_archive_leaves_a_cold_home_for_retry(self):
        self.assertEqual(self.run_script("push", str(self.home)).returncode, 0)
        archive = next((self.root / "registry").rglob("gradle-caches.tar.gz"))
        original = archive.read_bytes()
        archive.write_bytes(original[:-8])
        target = self.root / "new"
        result = self.run_script("pull", str(target))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("this build fetches from Maven", result.stdout)
        self.assertEqual(list(target.iterdir()), [])

        archive.write_bytes(original)
        result = self.run_script("pull", str(target))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue((target / "caches/modules-2/files-2.1/g/a/1/a.jar").is_file())

    def test_the_archive_holds_only_the_caches_directory(self):
        self.run_script("push", str(self.home))
        archive = next((self.root / "registry").rglob("gradle-caches.tar.gz"))
        with tarfile.open(archive) as tar:
            self.assertTrue(all(name == "caches" or name.startswith("caches/") for name in tar.getnames()))

    def test_a_warm_home_is_left_alone(self):
        self.run_script("push", str(self.home))
        (self.home / "caches/marker").write_text("local", encoding="utf-8")
        result = self.run_script("pull", str(self.home))
        self.assertIn("already warm", result.stdout)
        self.assertTrue((self.home / "caches/marker").exists())

    def test_an_existing_tag_is_not_written_again(self):
        self.run_script("push", str(self.home))
        (self.home / "caches/modules-2/files-2.1/g/a/1/b.jar").write_text("new", encoding="utf-8")
        result = self.run_script("push", str(self.home))
        self.assertIn("already exists", result.stdout)
        self.run_script("pull", str(self.root / "new"))
        self.assertFalse((self.root / "new/caches/modules-2/files-2.1/g/a/1/b.jar").exists())

    def test_push_needs_a_caches_directory_and_a_reference(self):
        self.assertEqual(self.run_script("push", str(self.root / "none")).returncode, 1)
        env = {key: value for key, value in self.env.items() if key != "STORE_REF"}
        self.assertNotEqual(self.run_script("pull", str(self.root / "new"), env=env).returncode, 0)


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        document = yaml.safe_load((ROOT / ".github/workflows/container.yaml").read_text(encoding="utf-8"))
        self.steps = document["jobs"]["build"]["steps"]
        self.names = [step.get("name") for step in self.steps]

    def step(self, name):
        return self.steps[self.names.index(name)]

    def test_restore_runs_after_the_actions_cache_and_before_the_build(self):
        restore = self.names.index("Restore the Gradle dependency store when the cache is cold")
        self.assertLess(self.names.index("Restore the Gradle cache"), restore)
        self.assertLess(restore, self.names.index("Build images"))

    def test_only_a_build_of_main_writes_the_store(self):
        save = self.step("Save the Gradle dependency store to GHCR")
        self.assertEqual(save["if"], "github.event_name == 'push' && github.ref == 'refs/heads/main'")
        self.assertLess(self.names.index("Build images"), self.names.index(save["name"]))

    def test_both_steps_use_the_same_reference_keyed_by_the_source_pin(self):
        reference = ("ghcr.io/${{ github.repository }}/takserver-gradle-store:"
                     "${{ steps.src.outputs.sha }}-${{ matrix.arch }}")
        for name in ("Restore the Gradle dependency store when the cache is cold",
                     "Save the Gradle dependency store to GHCR"):
            with self.subTest(step=name):
                self.assertEqual(self.step(name)["env"]["STORE_REF"], reference)


if __name__ == "__main__":
    unittest.main()
