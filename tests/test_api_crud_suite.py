# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The API suite under tests/crud writes to the server it runs against.

It must stay out of the default Playwright run, and its recorded surface must
be the release the image build takes from upstream.
"""

from pathlib import Path
import json
import re
import unittest


ROOT = Path(__file__).resolve().parents[1]
CRUD = ROOT / "tests" / "crud"


def built_tag():
    bake = (ROOT / ".github/container-and-chart/docker/docker-bake.hcl").read_text(encoding="utf-8")
    match = re.search(r'variable\s+"TAG"\s*\{\s*default\s*=\s*"([^"]+)"', bake)
    assert match, "docker-bake.hcl no longer declares TAG"
    return match.group(1)


class ApiCrudSuiteTests(unittest.TestCase):
    def test_the_default_playwright_run_ignores_the_suite(self):
        config = (ROOT / "tests/playwright.config.ts").read_text(encoding="utf-8")
        self.assertIn("testIgnore: /crud\\//", config)

    def test_the_suite_runs_one_worker(self):
        config = (ROOT / "tests/playwright.crud.config.ts").read_text(encoding="utf-8")
        self.assertIn("workers: 1", config)
        self.assertIn("fullyParallel: false", config)

    def test_a_surface_is_recorded_for_the_release_the_images_build(self):
        surface = CRUD / "openapi" / f"{built_tag().lower()}.json"
        self.assertTrue(surface.is_file(), f"record {surface.name} with tests/crud/scripts/record-openapi.sh")
        doc = json.loads(surface.read_text(encoding="utf-8"))
        methods = {"get", "post", "put", "delete", "patch"}
        operations = sum(1 for item in doc["paths"].values() for method in item if method in methods)
        self.assertGreater(operations, 300)
        self.assertNotIn("servers", doc, "the recorded surface must not carry the host it was recorded from")

    def test_the_task_is_not_part_of_the_default_run(self):
        tasks = (ROOT / "tasks/test.yaml").read_text(encoding="utf-8")
        self.assertIn("- name: api-crud", tasks)
        all_task = tasks.split("- name: all", 1)[1].split("\n  - name:", 1)[0]
        self.assertNotIn("api-crud", all_task)

    def test_the_task_passes_the_release_into_the_container(self):
        tasks = (ROOT / "tasks/test.yaml").read_text(encoding="utf-8")
        block = tasks.split("- name: api-crud", 1)[1].split("\n  - name:", 1)[0]
        self.assertIn('-e TAK_VERSION="${tak_version}"', block)
        self.assertIn("--config playwright.crud.config.ts --project=api", block)

    def test_the_api_project_needs_the_caller_to_allow_writes(self):
        config = (ROOT / "tests/playwright.crud.config.ts").read_text(encoding="utf-8")
        self.assertIn('{ name: "api", testDir: "./crud/tests/api", dependencies: ["consent"] }', config)
        consent = (CRUD / "tests/consent.setup.ts").read_text(encoding="utf-8")
        self.assertIn("process.env.RUN_TAK_API_MUTATION_E2E !== '1'", consent)

    def test_the_task_refuses_without_the_opt_in(self):
        tasks = (ROOT / "tasks/test.yaml").read_text(encoding="utf-8")
        block = tasks.split("- name: api-crud", 1)[1].split("\n  - name:", 1)[0]
        self.assertIn('if [ "${RUN_TAK_API_MUTATION_E2E:-}" != 1 ]; then', block)
        self.assertLess(block.index("RUN_TAK_API_MUTATION_E2E:-"), block.index("docker run"))

    def test_ci_runs_the_suite_only_on_the_cluster_the_install_job_creates(self):
        workflow = (ROOT / ".github/workflows/test.yaml").read_text(encoding="utf-8")
        self.assertEqual(workflow.count("uds run test:api-crud"), 1)
        step = workflow.split("- name: TAK Server API suite on the disposable cluster", 1)[1].split("\n      - name:", 1)[0]
        self.assertIn("steps.install-execution.outcome == 'success'", step)
        self.assertIn('RUN_TAK_API_MUTATION_E2E: "1"', step)

    def test_a_405_from_the_enrollment_connector_is_not_an_authorization_pass(self):
        config = (CRUD / "src/config.ts").read_text(encoding="utf-8")
        rejected = config.split("export const REJECTED_STATUSES", 1)[1].split(";", 1)[0]
        self.assertNotIn("405", rejected)
        surface = (CRUD / "tests/api/surface.spec.ts").read_text(encoding="utf-8")
        application = surface.split("every protected operation rejects unauthenticated access", 1)[1].split("test.describe(", 1)[0]
        self.assertIn("anonApi.request", application)
        # A 405 counts only when the same route answers 405 to an anonymous
        # write to a path no controller maps, which is asked of the server.
        self.assertIn("let allowed = REJECTED_STATUSES;", application)
        self.assertIn("anonApi.request(op.method, UNMAPPED_PATH)", application)
        self.assertIn("allowed = rejectedWriteStatuses(writeControl);", application)
        self.assertIn("op.method.toLowerCase() !== 'get'", application)
        self.assertIn("return controlStatus === 405 ? [...REJECTED_STATUSES, 405] : REJECTED_STATUSES;", config)
        enrollment = surface.split("the enrollment-only 8446 connector answers no API operation", 1)[1].split("test.describe(", 1)[0]
        self.assertIn("enrollmentApi.request", enrollment)
        self.assertIn("expect(ENROLLMENT_CONNECTOR_STATUSES", enrollment)

    def test_the_task_points_the_unauthenticated_tests_at_the_application_route(self):
        tasks = (ROOT / "tasks/test.yaml").read_text(encoding="utf-8")
        block = tasks.split("- name: api-crud", 1)[1].split("\n  - name:", 1)[0]
        self.assertIn('-e TAK_SSO_URL="https://takserver.uds.dev/"', block)
        self.assertIn("-e TAK_HTTPS_URL=", block)

    def test_the_task_tells_the_suite_whether_the_image_has_the_route_patch(self):
        # The container mounts tests/ only, so the suite's own check for the
        # patch file would always say no.
        tasks = (ROOT / "tasks/test.yaml").read_text(encoding="utf-8")
        block = tasks.split("- name: api-crud", 1)[1].split("\n  - name:", 1)[0]
        self.assertIn("if [ -f .github/container-and-chart/docker/mission-route-paths.patch ]; then", block)
        self.assertIn('-e TAK_MISSION_ROUTES_PATCHED="${routes_patched}"', block)
        self.assertIn('-v "$(pwd)/tests:/app"', block)

    def test_no_spec_reaches_into_the_server_with_a_shell(self):
        # One helper may run a program, and only local openssl, to make key
        # material Node cannot make itself.
        helper = CRUD / "src" / "pki.ts"
        for path in CRUD.rglob("*.ts"):
            if "node_modules" in path.parts:
                continue
            text = path.read_text(encoding="utf-8")
            if path == helper:
                self.assertEqual(text.count("execFileSync("), 1, "one call site")
                self.assertIn("execFileSync('openssl', args, { stdio: 'ignore' })", text)
                for reach in ("kubectl", "docker", "exec(", "spawn"):
                    self.assertNotIn(reach, text)
                continue
            self.assertNotIn("child_process", text, path)


if __name__ == "__main__":
    unittest.main()
