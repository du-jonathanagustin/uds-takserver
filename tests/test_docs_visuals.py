# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The docs' screenshots and video posters: every one that is linked exists,
every one that exists is linked, and each still comes from the recorder."""

from pathlib import Path
import re
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "docs-site" / "public"
DEMO = PUBLIC / "demo"
# Markdown image, HTML src/poster/srcset, or a bare repository path.
LINK = re.compile(r"""(?:\]\(|(?:src|poster|srcset)=["'])([^)"'\s]+)""")


def pages():
    return [ROOT / "README.md", *sorted((ROOT / "docs").rglob("*.md"))]


def linked():
    """Repository paths under docs-site/public that a page links to."""
    found = {}
    for page in pages():
        for target in LINK.findall(page.read_text(encoding="utf-8")):
            if "docs-site/public/" not in target or "://" in target:
                continue
            path = (page.parent / target.split("#", 1)[0]).resolve()
            found.setdefault(path, []).append(page.relative_to(ROOT).as_posix())
    return found


def tracked(directory):
    out = subprocess.run(["git", "-C", str(ROOT), "ls-files", "--", str(directory.relative_to(ROOT))],
                         check=True, capture_output=True, text=True).stdout
    return [ROOT / line for line in out.splitlines()]


class DocsVisualsTests(unittest.TestCase):
    def test_every_linked_visual_exists(self):
        missing = {path.relative_to(ROOT).as_posix(): users for path, users in linked().items() if not path.is_file()}
        self.assertEqual(missing, {})

    def test_every_published_visual_is_linked(self):
        # The site copies docs-site/public as it is, so a file nothing links
        # to is still published. The two long videos' posters go with the videos
        # docs-site/scripts/demo-videos.mjs embeds, not with a page's own link.
        site_only = {"demo-deploy.jpg", "demo-operate-and-trust.jpg"}
        used = set(linked())
        unused = sorted(path.relative_to(ROOT).as_posix() for path in tracked(DEMO)
                        if path not in used and path.name not in site_only)
        self.assertEqual(unused, [])
        embed = (ROOT / "docs-site" / "scripts" / "demo-videos.mjs").read_text(encoding="utf-8")
        for name in site_only:
            self.assertIn(name.replace(".jpg", ".mp4"), embed, name)

    def test_stills_are_the_recorder_s_and_posters_are_the_clips(self):
        # demo/sync-assets.py writes stills to screens/ as WebP and clip
        # posters beside them as JPEG. Anything else in this directory was
        # put there by hand and has no recording behind it.
        legacy = {
            # A frame of an earlier video in the old window frame. The
            # recorder now saves an atak-device still; the next recording
            # replaces this file and this entry goes.
            "atak-device.webp",
        }
        for path in tracked(DEMO):
            relative = path.relative_to(DEMO).as_posix()
            if relative in legacy:
                continue
            self.assertRegex(relative, r"^(screens/[a-z0-9-]+\.webp|demo-[a-z-]+\.jpg)$")

    def test_still_names_are_unique_across_the_walkthroughs_and_tapes(self):
        names = []
        for spec in sorted((ROOT / "tests" / "demo").glob("*.ts")):
            names += re.findall(r'\bstill\(\w+, "([^"]+)"\)', spec.read_text(encoding="utf-8"))
        for tape in sorted((ROOT / "demo" / "tapes").glob("*.tape")):
            names += re.findall(r'Screenshot "demo/out/shots/([^"]+)\.png"', tape.read_text(encoding="utf-8"))
        self.assertEqual(sorted(names), sorted(set(names)))
        for name in names:
            self.assertRegex(name, r"^[a-z0-9]+(-[a-z0-9]+)*$")
        # Every still in the docs has a walkthrough or tape that saves it.
        published = {path.stem for path in tracked(DEMO / "screens")}
        self.assertEqual(sorted(published - set(names)), [])


if __name__ == "__main__":
    unittest.main()
