# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""k3d-load-image.sh loads an image into a k3d node and proves it is there.

`k3d image import` logged "failed to import images" and exited 0 twice in one
night; the install that followed sat in ImagePullBackOff until it timed out.
"""

import os
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / ".github" / "scripts" / "k3d-load-image.sh"

# A docker that records calls. FAIL_IMPORTS makes that many imports fail;
# LISTED is what the node's containerd lists after a good import.
FAKE_DOCKER = """#!/usr/bin/env bash
echo "$*" >> "$CALLS"
case "$1" in
  image) exit 0 ;;
  save) echo tar; exit 0 ;;
  exec)
    if [[ "$*" == *"images import"* ]]; then
      cat > /dev/null
      count=$(cat "$STATE" 2>/dev/null || echo 0)
      echo $((count + 1)) > "$STATE"
      if (( count < FAIL_IMPORTS )); then exit 1; fi
      touch "$STATE.done"; exit 0
    fi
    if [[ "$*" == *"images ls -q"* ]]; then
      if [[ -e "$STATE.done" ]]; then printf '%s\\n' $LISTED; fi
      exit 0
    fi ;;
esac
exit 0
"""


class K3dLoadImageTests(unittest.TestCase):
    def run_script(self, image, listed, fail_imports=0):
        with tempfile.TemporaryDirectory() as directory:
            work = Path(directory)
            docker = work / "docker"
            docker.write_text(FAKE_DOCKER)
            docker.chmod(docker.stat().st_mode | stat.S_IXUSR)
            (work / "sleep").write_text("#!/bin/sh\nexit 0\n")
            (work / "sleep").chmod(0o755)
            env = dict(os.environ, PATH=f"{work}{os.pathsep}{os.environ['PATH']}", CALLS=str(work / "calls"),
                       STATE=str(work / "state"), FAIL_IMPORTS=str(fail_imports), LISTED=listed)
            result = subprocess.run(["bash", str(SCRIPT), "fedhub", image], env=env, capture_output=True, text=True, check=False)
            calls = (work / "calls").read_text().splitlines()
        return result, calls

    def test_an_image_that_is_listed_afterwards_is_loaded(self):
        result, calls = self.run_script("fedhub-ci/hub:1", "docker.io/fedhub-ci/hub:1")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("exec -i k3d-fedhub-server-0 ctr -n k8s.io images import -", calls)

    def test_an_import_that_fails_once_is_retried(self):
        result, calls = self.run_script("fedhub-ci/hub:1", "docker.io/fedhub-ci/hub:1", fail_imports=1)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(sum("images import" in call for call in calls), 2)

    def test_an_import_that_reports_success_but_leaves_no_image_fails(self):
        # What k3d image import did: no error status, and no image in the node.
        result, _ = self.run_script("fedhub-ci/hub:1", "docker.io/other/image:1")
        self.assertEqual(result.returncode, 1)
        self.assertIn("could not load fedhub-ci/hub:1 into k3d-fedhub-server-0", result.stderr)

    def test_names_are_matched_the_way_containerd_lists_them(self):
        for image, listed in (("busybox:1", "docker.io/library/busybox:1"),
                              ("ghcr.io/o/r:1", "ghcr.io/o/r:1"),
                              ("localhost:5000/r:1", "localhost:5000/r:1")):
            with self.subTest(image=image):
                result, _ = self.run_script(image, listed)
                self.assertEqual(result.returncode, 0, result.stderr)

    def test_the_workflow_uses_it_and_reruns_when_it_changes(self):
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        self.assertIn('.github/scripts/k3d-load-image.sh fedhub "fedhub-ci/takserver-federation-hub:${TAG}"', workflow)
        self.assertEqual(workflow.count("      - .github/scripts/k3d-load-image.sh\n"), 2)


if __name__ == "__main__":
    unittest.main()
