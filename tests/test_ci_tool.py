# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""ci-tool.sh takes a file from the registry or the release, by checksum."""

import hashlib
import http.server
import os
import pathlib
import subprocess
import tempfile
import threading
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / ".github/scripts/ci-tool.sh"
LIST = ROOT / ".github/ci-tools/tools.tsv"
GOOD = b"the release file\n"
SHA = hashlib.sha256(GOOD).hexdigest()


class Server(http.server.ThreadingHTTPServer):
    """A registry (/token, /v2/.../blobs/...) and a release host (/release)."""

    def __init__(self):
        super().__init__(("127.0.0.1", 0), Handler)
        self.blob = None  # bytes the registry returns, or None for 404
        self.release = []  # statuses the release URL answers, in order
        self.authorized = []
        self.requests = []


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def reply(self, code, body=b""):
        self.send_response(code)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        server = self.server
        server.requests.append(self.path)
        if self.path.startswith("/token"):
            return self.reply(200, b'{"token":"t0k"}')
        if "/blobs/" in self.path:
            server.authorized.append(self.headers.get("Authorization"))
            if server.blob is None or not self.path.endswith("sha256:" + SHA):
                return self.reply(404)
            return self.reply(200, server.blob)
        if self.path == "/release":
            code = server.release.pop(0) if server.release else 200
            return self.reply(code, GOOD if code == 200 else b"")
        return self.reply(404)


class CiToolTests(unittest.TestCase):
    def setUp(self):
        self.server = Server()
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.shutdown)
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = pathlib.Path(self.tmp.name)
        self.port = self.server.server_address[1]
        (self.dir / "list.tsv").write_text(
            "# comment\n" f"tool\tv1\tamd64\t{SHA}\thttp://127.0.0.1:{self.port}/release\n"
        )

    def fetch(self, version="v1"):
        out = self.dir / "out"
        env = {
            **os.environ,
            "CI_TOOL_REPO": f"127.0.0.1:{self.port}/owner/repo/ci-tools",
            "CI_TOOL_SCHEME": "http",
            "CI_TOOL_LIST": str(self.dir / "list.tsv"),
            "CI_TOOL_RETRY_DELAY": "0",
            "NO_PROXY": "127.0.0.1",
            "no_proxy": "127.0.0.1",
        }
        result = subprocess.run(
            ["bash", str(SCRIPT), "fetch", "tool", version, "amd64", str(out)],
            env=env, capture_output=True, text=True, check=False,
        )
        return result, out

    def test_registry_copy_is_used_and_the_release_is_not_asked(self):
        self.server.blob = GOOD
        result, out = self.fetch()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(out.read_bytes(), GOOD)
        self.assertEqual(self.server.authorized, ["Bearer t0k"])
        self.assertNotIn("/release", self.server.requests)
        self.assertIn("from 127.0.0.1", result.stderr)

    def test_missing_registry_copy_falls_back_to_the_release(self):
        result, out = self.fetch()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(out.read_bytes(), GOOD)
        self.assertIn("from the release", result.stderr)

    def test_release_answering_618_is_retried(self):
        self.server.release = [618, 618, 200]
        result, out = self.fetch()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(out.read_bytes(), GOOD)
        self.assertEqual(self.server.requests.count("/release"), 3)

    def test_wrong_bytes_from_the_registry_are_not_accepted(self):
        self.server.blob = b"something else\n"
        result, out = self.fetch()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(out.read_bytes(), GOOD)
        self.assertIn("returned other bytes", result.stderr)

    def test_wrong_bytes_from_both_fail_and_leave_no_file(self):
        self.server.blob = b"something else\n"
        (self.dir / "list.tsv").write_text(
            f"tool\tv1\tamd64\t{'0' * 64}\thttp://127.0.0.1:{self.port}/release\n"
        )
        result, out = self.fetch()
        self.assertEqual(result.returncode, 1)
        self.assertFalse(out.exists())
        self.assertIn("SHA-256 verification failed", result.stderr)

    def test_release_that_never_answers_fails(self):
        self.server.release = [618] * 10
        result, out = self.fetch()
        self.assertEqual(result.returncode, 1)
        self.assertFalse(out.exists() and out.read_bytes() == GOOD)

    def test_unlisted_version_exits_3(self):
        result, _ = self.fetch("v2")
        self.assertEqual(result.returncode, 3)
        self.assertEqual(self.server.requests, [])


class ListTests(unittest.TestCase):
    def test_every_row_is_complete_and_pinned_to_https(self):
        rows = [line.split("\t") for line in LIST.read_text().splitlines() if line and not line.startswith("#")]
        self.assertTrue(rows)
        seen = set()
        for row in rows:
            self.assertEqual(len(row), 5, row)
            name, version, arch, sha, url = row
            self.assertIn(arch, {"amd64", "arm64"})
            self.assertRegex(sha, r"^[0-9a-f]{64}$")
            self.assertTrue(url.startswith("https://"), url)
            self.assertIn(version, url)
            self.assertNotIn((name, version, arch), seen)
            seen.add((name, version, arch))

    def test_the_install_action_asks_the_list_first(self):
        action = (ROOT / ".github/actions/install-uds-cli/action.yaml").read_text()
        self.assertIn("ci-tool.sh", action)
        self.assertIn("fetch uds-cli", action)


if __name__ == "__main__":
    unittest.main()
