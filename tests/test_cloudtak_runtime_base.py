# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""CloudTAK's runtime base is a Docker Hardened Image pinned by digest.

dhi.io needs a login to pull, so every workflow that builds the image must log
in before it builds. The pod runs as uid 101, which the hardened base does not
define, so the image must.
"""

from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[1]
DOCKERFILE = ROOT / ".github/container-and-chart/cloudtak/Dockerfile"


class CloudtakRuntimeBaseTests(unittest.TestCase):
    def setUp(self):
        self.dockerfile = DOCKERFILE.read_text(encoding="utf-8")

    def test_the_runtime_stage_is_a_hardened_image_pinned_by_digest(self):
        stages = re.findall(r"^FROM (\S+)", self.dockerfile, flags=re.M)
        self.assertRegex(stages[-1], r"^dhi\.io/nginx:1-alpine3\.24-dev@sha256:[0-9a-f]{64}$")

    def test_the_image_defines_the_uid_the_pod_runs_as(self):
        self.assertIn("adduser -u 101", self.dockerfile)
        self.assertIn("USER 101:101", self.dockerfile)
        chart = (ROOT / "charts/cloudtak/templates/cloudtak.yaml").read_text(encoding="utf-8")
        self.assertIn("runAsUser: 101", chart)

    def test_native_modules_can_tell_the_base_is_alpine(self):
        # node-gyp-build picks a musl prebuild only when /etc/alpine-release
        # exists. The hardened image lacks it, and the first install test
        # crash-looped on @datadog/pprof's glibc build.
        self.assertIn("/etc/alpine-release", self.dockerfile)
        final = self.dockerfile.split("FROM dhi.io/nginx", 1)[1]
        self.assertIn("require(m + '@datadog/pprof'); require(m + 'sharp')", final)
        self.assertLess(final.index("alpine-release; fi"), final.index("require(m + '@datadog/pprof')"))

    def test_each_workflow_that_builds_the_image_logs_in_to_dhi_first(self):
        builds = {
            ".github/workflows/test.yaml": "cloudtak/build.sh --if-changed",
            ".github/workflows/cloudtak-image.yaml": "cloudtak/build.sh --if-changed",
        }
        for path, command in builds.items():
            with self.subTest(workflow=path):
                text = (ROOT / path).read_text(encoding="utf-8")
                build = text.index(command)
                job_start = text.rfind("\n    steps:", 0, build)
                login = text.find("registry: dhi.io", job_start, build)
                self.assertNotEqual(login, -1, f"{path} builds CloudTAK without logging in to dhi.io")


if __name__ == "__main__":
    unittest.main()
