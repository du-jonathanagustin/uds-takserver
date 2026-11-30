#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Resolve a published Release Please version reachable from main, never a dev tag."""

import argparse
import importlib.util
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path


_PACKAGE_SPEC = importlib.util.spec_from_file_location(
    'published_package_ref', Path(__file__).resolve().parents[1] / '.github/scripts/published_package_ref.py')
_PACKAGE_MODULE = importlib.util.module_from_spec(_PACKAGE_SPEC)
_PACKAGE_SPEC.loader.exec_module(_PACKAGE_MODULE)


VERSION = re.compile(r"^v?(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")
RELEASE_TAG_REFSPEC = "refs/tags/v*:refs/tags/v*"


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def releases(repository):
    page = 1
    while True:
        request = urllib.request.Request(
            f"https://api.github.com/repos/{repository}/releases?per_page=100&page={page}",
            headers={"Accept": "application/vnd.github+json"},
        )
        if os.environ.get("GH_TOKEN"):
            request.add_header("Authorization", "Bearer " + os.environ["GH_TOKEN"])
        with urllib.request.urlopen(request, timeout=30) as response:
            batch = json.load(response)
        if not isinstance(batch, list):
            raise RuntimeError("Release API did not return a release list")
        yield from batch
        if len(batch) < 100:
            return
        page += 1


def select_release(items, head=None, pin=None, main_ref="refs/remotes/origin/main"):
    """Pick the newest published release, skipping one tagged on the commit under test.

    With pin, use exactly that published release. The pinned PostgreSQL 15
    upgrade job sets UPGRADE_BASELINE_TAG=v0.6.0.
    """
    candidates = []
    for release in items:
        tag = release.get("tag_name", "")
        match = VERSION.fullmatch(tag)
        if not match or release.get("draft") or release.get("prerelease"):
            continue
        if not release.get("published_at"):
            continue
        candidates.append((tuple(map(int, match.groups())), tag, match))
    if not candidates:
        stable_tags = [tag for tag in git("tag", "--list").splitlines() if VERSION.fullmatch(tag)]
        if stable_tags:
            raise RuntimeError("Stable Git tags exist but no published Release Please release is available")
        return None
    candidates.sort(key=lambda candidate: candidate[0], reverse=True)
    if pin:
        pinned = [candidate for candidate in candidates if candidate[1] == pin]
        if not pinned:
            raise RuntimeError(f"Pinned baseline {pin} is not a published release")
        candidates = pinned
    _, tag, match = candidates[0]
    ref = f"refs/tags/{tag}"
    # Never fall back to an older release if the latest baseline is invalid.
    commit = git("rev-parse", "--verify", f"{ref}^{{commit}}")
    if head and commit == head and not pin:
        # The release commit itself: its package may not be published yet, and
        # upgrading a release to itself proves nothing. Use the one before it.
        if len(candidates) == 1:
            return None
        _, tag, match = candidates[1]
        ref = f"refs/tags/{tag}"
        commit = git("rev-parse", "--verify", f"{ref}^{{commit}}")
    subprocess.run(
        ["git", "merge-base", "--is-ancestor", commit, main_ref],
        check=True, capture_output=True,
    )
    manifest = json.loads(git("show", f"{ref}:.release-please-manifest.json"))
    version = ".".join(match.groups())
    if manifest.get(".") != version:
        raise RuntimeError(f"Release {tag} does not match its Release Please manifest")
    return {
        "tag": tag,
        "version": version,
        "commit": commit,
        "package": _PACKAGE_MODULE.published_package_ref(version),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    upstream = os.environ.get("UPGRADE_BASELINE_REPOSITORY")
    repository = upstream or os.environ.get(
        "GITHUB_REPOSITORY", "jonathanagustin/uds-takserver"
    )
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository):
        raise RuntimeError("Invalid repository name")
    # Restrict the fetch to release tags. A moved release tag still fails.
    remote = f"https://github.com/{repository}.git" if upstream else "origin"
    main_ref = "refs/remotes/upgrade-baseline/main" if upstream else "refs/remotes/origin/main"
    main_refspec = f"refs/heads/main:{main_ref}" if upstream else "main"
    subprocess.run(["git", "fetch", "--no-tags", remote, main_refspec, RELEASE_TAG_REFSPEC], check=True)
    head = os.environ.get("GITHUB_SHA") or git("rev-parse", "HEAD")
    pin = os.environ.get("UPGRADE_BASELINE_TAG") or None
    if pin and not VERSION.fullmatch(pin):
        raise RuntimeError(f"UPGRADE_BASELINE_TAG {pin} is not a release tag")
    baseline = select_release(releases(repository), head=head, pin=pin, main_ref=main_ref)
    args.output.write_text(json.dumps(baseline) + "\n", encoding="utf-8")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            output.write(f"available={str(baseline is not None).lower()}\n")
    if baseline is None:
        notice = "no released baseline yet; upgrade test not run"
        print(f"::notice::{notice}")
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
                summary.write(notice + "\n")
        return
    print(f"Upgrade baseline: {baseline['tag']} ({baseline['commit']})")
    print(f"Released package: {baseline['package']}")


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, subprocess.CalledProcessError, OSError, ValueError) as error:
        print(f"::error title=Upgrade baseline unavailable::{error}", file=sys.stderr)
        sys.exit(1)
