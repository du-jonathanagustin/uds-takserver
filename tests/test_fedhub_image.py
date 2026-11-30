# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The Federation Hub image is built for review and is not published.

It must not change the six TAK Server images, must carry the upstream license
files, must run unprivileged, and nothing may push or deploy it yet.
"""

from pathlib import Path
import re
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[1]
FEDHUB = ROOT / ".github/container-and-chart/fedhub"
TAK = ROOT / ".github/container-and-chart/docker"


def arg(dockerfile, name):
    match = re.search(rf"^ARG {name}=(\S+)$", dockerfile, flags=re.M)
    assert match, f"no ARG {name}"
    return match.group(1)


class FedhubImageTests(unittest.TestCase):
    def setUp(self):
        self.dockerfile = (FEDHUB / "Dockerfile").read_text(encoding="utf-8")

    def test_it_uses_the_base_image_the_tak_server_images_use(self):
        tak = (TAK / "Dockerfile").read_text(encoding="utf-8")
        for name in ("BUILDER_IMAGE", "RUNTIME_IMAGE"):
            with self.subTest(arg=name):
                self.assertEqual(arg(self.dockerfile, name), arg(tak, name))
                self.assertRegex(arg(self.dockerfile, name), r"^dhi\.io/.+@sha256:[0-9a-f]{64}$")

    def test_the_tak_server_dockerfile_does_not_build_the_hub(self):
        tak = (TAK / "Dockerfile").read_text(encoding="utf-8")
        self.assertNotIn("federation-hub", tak)

    def test_it_builds_with_upstreams_own_packaging_task(self):
        self.assertIn(":takserver-package:federation-hub:constructFedhubDockerZip", self.dockerfile)
        self.assertIn('test "$(git -C /src write-tree)" = "${UPSTREAM_TREE}"', self.dockerfile)

    def test_the_builder_has_the_tools_the_gradle_build_shells_out_to(self):
        # :takserver-protobuf:applyGrpcPatch runs `patch`; the first CI build
        # failed without it. The TAK Server builder installs the same set.
        builder = self.dockerfile.split("FROM ${RUNTIME_IMAGE} AS federation-hub", 1)[0]
        for tool in ("patch", "diffutils", "git", "unzip"):
            with self.subTest(tool=tool):
                self.assertRegex(builder, rf"(?m)^\s+{tool} \\$")

    def test_it_ships_the_upstream_license_files_and_a_notice(self):
        self.assertIn(
            "cp /src/LICENSE.md /src/LICENSE.txt /src/THIRDPARTY.md /src/INTENT.md /licenses-root/",
            self.dockerfile,
        )
        self.assertIn("COPY --from=builder /licenses-root /licenses/takserver", self.dockerfile)
        self.assertIn("COPY NOTICE.md /licenses/NOTICE.md", self.dockerfile)
        self.assertIn('org.opencontainers.image.licenses="GPL-3.0-only"', self.dockerfile)
        notice = (FEDHUB / "NOTICE.md").read_text(encoding="utf-8")
        self.assertIn("not built, endorsed, or supported by the TAK Product Center", notice)
        self.assertIn("supervise.sh", notice)

    def test_the_build_context_sends_only_the_files_the_image_copies(self):
        ignore = (FEDHUB / ".dockerignore").read_text(encoding="utf-8").split()
        self.assertEqual(ignore, ["*", "!Dockerfile", "!NOTICE.md", "!supervise.sh"])

    def test_it_runs_unprivileged_under_the_supervisor(self):
        final = self.dockerfile.split("FROM ${RUNTIME_IMAGE} AS federation-hub", 1)[1]
        self.assertTrue(final.rstrip().endswith('ENTRYPOINT ["/opt/tak/federation-hub/supervise.sh"]'))
        self.assertEqual(re.findall(r"^USER (\S+)$", final, flags=re.M)[-1], "1000:1000")

    def test_the_supervisor_starts_policy_first_and_stops_when_a_process_exits(self):
        script = (FEDHUB / "supervise.sh").read_text(encoding="utf-8")
        order = [script.index(f"start {name} java") for name in ("policy", "broker", "ui", "plugin-manager")]
        self.assertEqual(order, sorted(order))
        self.assertLess(script.index("/dev/tcp/127.0.0.1/${ignite_port}"), script.index("start broker java"))
        self.assertIn("wait -n -p exited", script)
        self.assertNotIn("tail -f /dev/null", script.split("set -euo pipefail", 1)[1])
        subprocess.run(["bash", "-n", str(FEDHUB / "supervise.sh")], check=True)
        subprocess.run(["bash", "-n", str(FEDHUB / "smoke.sh")], check=True)

    def test_the_bake_file_builds_the_release_the_tak_images_build(self):
        def tag(path):
            text = path.read_text(encoding="utf-8")
            return re.search(r'variable\s+"TAG"\s*\{\s*default\s*=\s*"([^"]+)"', text).group(1)

        self.assertEqual(tag(FEDHUB / "docker-bake.hcl"), tag(TAK / "docker-bake.hcl"))

    def test_nothing_publishes_or_deploys_the_image(self):
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        self.assertNotIn("ghcr.io", workflow)
        self.assertNotIn("--push", workflow)
        self.assertNotIn("packages: write", workflow)
        self.assertIn("smoke.sh", workflow)
        for path in ("zarf.yaml", "common/zarf.yaml"):
            with self.subTest(file=path):
                self.assertNotIn("federation-hub", (ROOT / path).read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
