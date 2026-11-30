# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The Federation Hub image is built from source, tested, and published from main.

It must not change the six TAK Server images, must carry the upstream license
files, must run unprivileged, and may be pushed only from main after its smoke test.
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
        self.assertEqual(ignore, ["*", "!Dockerfile", "!NOTICE.md", "!supervise.sh", "!third-party-notice.py", "!third-party-licenses.tsv"])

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

    def test_main_publishes_the_tested_image_and_a_pull_request_does_not(self):
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        # Only a run on main may push. A pull request builds and tests.
        self.assertIn("PUBLISH: ${{ github.event_name != 'pull_request' && github.ref == 'refs/heads/main' }}", workflow)
        self.assertEqual(workflow.count("if: env.PUBLISH == 'true'"), 3)
        self.assertIn("if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'", workflow)
        # The pushed image is the one the smoke test ran against, retagged.
        smoke = workflow.index("smoke.sh")
        push = workflow.index("docker push")
        self.assertLess(smoke, push)
        self.assertIn('docker tag "fedhub-ci/takserver-federation-hub:${TAG}" "${ref}"', workflow)
        self.assertNotIn("--push", workflow)
        # Both architectures are built natively, joined, and attested.
        for text in ("ubuntu-24.04-arm", "imagetools create", "./.github/actions/attest-images",
                     "attestations: write", "id-token: write"):
            self.assertIn(text, workflow)

    def test_the_workflow_tag_is_the_tag_the_image_is_built_with(self):
        import re
        workflow = (ROOT / ".github/workflows/fedhub-image.yaml").read_text(encoding="utf-8")
        bake = (FEDHUB / "docker-bake.hcl").read_text(encoding="utf-8")
        built = re.search(r'variable\s+"TAG"\s*\{\s*default\s*=\s*"([^"]+)"', bake).group(1)
        self.assertIn(f"  TAG: {built}\n", workflow)

    def test_no_zarf_package_deploys_it_yet(self):
        for path in ("zarf.yaml", "common/zarf.yaml"):
            with self.subTest(file=path):
                self.assertNotIn("federation-hub", (ROOT / path).read_text(encoding="utf-8"))

    def test_every_bundled_library_has_to_be_accounted_for(self):
        dockerfile = (FEDHUB / "Dockerfile").read_text(encoding="utf-8")
        self.assertIn("python3 /opt/third-party/third-party-notice.py /fedhub-root/jars", dockerfile)
        self.assertIn("test -s /licenses-root/third-party/THIRD-PARTY.md", dockerfile)
        # python3 is in the builder stage only.
        runtime = dockerfile.split("AS federation-hub", 1)[1]
        self.assertNotIn("python3", runtime)
        script = (FEDHUB / "third-party-notice.py").read_text(encoding="utf-8")
        self.assertIn("declare no license and are not in", script)
        self.assertIn("names libraries the image does not bundle", script)
        ignore = (FEDHUB / ".dockerignore").read_text(encoding="utf-8")
        for name in ("third-party-notice.py", "third-party-licenses.tsv"):
            self.assertIn(f"!{name}", ignore)

    def test_the_reviewed_license_table_is_well_formed(self):
        rows = [line.split("\t") for line in
                (FEDHUB / "third-party-licenses.tsv").read_text(encoding="utf-8").splitlines()
                if line.strip() and not line.startswith("#")]
        self.assertGreater(len(rows), 30)
        self.assertEqual([len(row) for row in rows if len(row) != 3], [])
        names = [row[0] for row in rows]
        self.assertEqual(len(names), len(set(names)), "a library is listed twice")
        for name, license_name, source in rows:
            with self.subTest(library=name):
                self.assertTrue(license_name.strip())
                self.assertTrue(source.strip(), "each line says where the license was confirmed")

    def test_the_notice_script_stops_on_an_unaccounted_library(self):
        import io
        import subprocess
        import tempfile
        import zipfile

        def jar(files):
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w") as archive:
                for member, text in files.items():
                    archive.writestr(member, text)
            return data.getvalue()

        pom = "<project><licenses><license><name>Apache License, Version 2.0</name></license></licenses></project>"
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            (tmp / "jars").mkdir()
            with zipfile.ZipFile(tmp / "jars" / "app.jar", "w") as outer:
                outer.writestr("BOOT-INF/lib/declared-1.0.jar", jar({"META-INF/maven/g/a/pom.xml": pom}))
                outer.writestr("BOOT-INF/lib/carries-2.0.jar",
                               jar({"META-INF/LICENSE": "Permission is hereby granted, free of charge, to any person"}))
                outer.writestr("BOOT-INF/lib/silent-3.0.jar", jar({"x.txt": "x"}))
            table = tmp / "reviewed.tsv"
            run = lambda: subprocess.run(
                ["python3", str(FEDHUB / "third-party-notice.py"), str(tmp / "jars"), str(table), str(tmp / "out")],
                capture_output=True, text=True, check=False)

            table.write_text("# none\n", encoding="utf-8")
            failed = run()
            self.assertNotEqual(failed.returncode, 0)
            self.assertIn("silent-3.0.jar", failed.stderr)
            self.assertNotIn("declared-1.0.jar", failed.stderr)

            table.write_text("silent\tBSD License\ta test\nabsent\tMIT License\ta test\n", encoding="utf-8")
            stale = run()
            self.assertNotEqual(stale.returncode, 0)
            self.assertIn("absent", stale.stderr)

            table.write_text("silent\tBSD License\ta test\n", encoding="utf-8")
            done = run()
            self.assertEqual(done.returncode, 0, done.stderr)
            listing = (tmp / "out" / "THIRD-PARTY.md").read_text(encoding="utf-8")
            self.assertIn("| `declared-1.0.jar` | Apache License, Version 2.0 | the library's Maven POM | 0 |", listing)
            self.assertIn("| `carries-2.0.jar` | MIT License | the license file the library carries | 1 |", listing)
            self.assertIn("| `silent-3.0.jar` | BSD License | reviewed: a test | 0 |", listing)
            self.assertTrue((tmp / "out" / "files" / "carries-2.0" / "META-INF_LICENSE").is_file())


if __name__ == "__main__":
    unittest.main()
