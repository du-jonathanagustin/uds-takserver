# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""The TAK Server and CloudTAK images carry the upstream license files and a
notice of this project's modifications."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TAK = ROOT / ".github/container-and-chart/docker"
CLOUDTAK = ROOT / ".github/container-and-chart/cloudtak"
TAK_LICENSE_COPY = ("COPY --from=takserver-src LICENSE.md LICENSE.txt THIRDPARTY.md INTENT.md "
                    "/licenses/takserver/")


def stages(dockerfile):
    """Map each final-stage name to its text."""
    parts = re.split(r"(?m)^FROM .* AS (\S+)$", dockerfile)
    return dict(zip(parts[1::2], parts[2::2]))


class TakServerImageTests(unittest.TestCase):
    def setUp(self):
        self.dockerfile = (TAK / "Dockerfile").read_text(encoding="utf-8")
        self.stages = stages(self.dockerfile)

    def test_every_runtime_base_copies_license_files_and_notice(self):
        # config inherits from cluster-base. messaging, api, and plugins get
        # cluster-base's /licenses through service-files and service-base.
        for stage in ("cluster-base", "takserver-database-setup", "takserver-ignite"):
            with self.subTest(stage=stage):
                self.assertIn(TAK_LICENSE_COPY, self.stages[stage])
                self.assertIn("COPY NOTICE.md /licenses/NOTICE.md", self.stages[stage])
        self.assertIn("FROM cluster-base AS takserver-config", self.dockerfile)
        self.assertIn("FROM cluster-base AS service-files", self.dockerfile)
        self.assertIn("        /licenses \\\n", self.stages["service-files"])
        self.assertIn("COPY --from=service-files /service-root/ /", self.stages["service-base"])
        for stage in ("takserver-messaging", "takserver-api", "takserver-plugins"):
            with self.subTest(stage=stage):
                self.assertIn(f"FROM service-base AS {stage}", self.dockerfile)

    def test_every_image_declares_its_license(self):
        for stage in ("takserver-config", "takserver-messaging", "takserver-api",
                      "takserver-plugins", "takserver-database-setup", "takserver-ignite"):
            with self.subTest(stage=stage):
                self.assertIn('org.opencontainers.image.licenses="GPL-3.0-only', self.stages[stage])

    def test_notice_is_in_the_build_context(self):
        ignore = (TAK / ".dockerignore").read_text(encoding="utf-8").splitlines()
        self.assertIn("!NOTICE.md", ignore)

    def test_notice_names_every_patch_and_a_date(self):
        notice = (TAK / "NOTICE.md").read_text(encoding="utf-8")
        for patch in sorted(path.name for path in TAK.glob("*.patch")):
            with self.subTest(patch=patch):
                self.assertIn(patch, notice)
        self.assertRegex(notice, r"modified version of TAK Server")
        self.assertRegex(notice, r"\b20\d\d-\d\d-\d\d\b")
        self.assertIn("/licenses/takserver/", notice)


class CloudTakImageTests(unittest.TestCase):
    def test_image_copies_license_file_and_notice(self):
        dockerfile = (CLOUDTAK / "Dockerfile").read_text(encoding="utf-8")
        self.assertIn("COPY --from=cloudtak-src LICENSE /licenses/cloudtak/LICENSE", dockerfile)
        self.assertIn("COPY NOTICE.md /licenses/NOTICE.md", dockerfile)

    def test_bake_passes_the_source_tree_as_a_context(self):
        bake = (CLOUDTAK / "docker-bake.hcl").read_text(encoding="utf-8")
        self.assertRegex(bake, r"cloudtak-src\s*=\s*CLOUDTAK_SRC")

    def test_notice_names_the_patch_and_a_date(self):
        notice = (CLOUDTAK / "NOTICE.md").read_text(encoding="utf-8")
        self.assertIn("patch-node-tak.mjs", notice)
        self.assertRegex(notice, r"\b20\d\d-\d\d-\d\d\b")
        self.assertIn("/licenses/cloudtak/LICENSE", notice)


if __name__ == "__main__":
    unittest.main()
