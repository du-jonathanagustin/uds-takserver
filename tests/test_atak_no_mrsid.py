# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""The ATAK-CIV build leaves out the proprietary MrSID Decode SDK."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class AtakNoMrsidTests(unittest.TestCase):
    def test_native_build_disables_mrsid(self):
        text = (ROOT / "atak/apk/prebuild.sh").read_text(encoding="utf-8")
        self.assertIn("mrsid_BINBUNDLE=disabled", text)

    def test_source_fetch_skips_every_mrsid_bundle(self):
        text = (ROOT / "atak/ci/fetch-source.sh").read_text(encoding="utf-8")
        self.assertIn("takthirdparty/distfiles/mrsid/*", text)
        for platform in ("win", "ios", "mac"):
            self.assertNotIn(f"distfiles/mrsid/{platform}*", text)

    def test_image_build_rejects_the_mrsid_library(self):
        text = (ROOT / "atak/apk/Dockerfile").read_text(encoding="utf-8")
        self.assertIn("grep -q 'libltidsdk\\.so'", text)
        self.assertIn('echo "atak-civ.apk contains libltidsdk.so" >&2; exit 1', text)


if __name__ == "__main__":
    unittest.main()
