# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""The demo deploy script and the Demo Video workflow must agree on the chapters.

demo/render-cast.py splits the deployment recording at each printed prompt and
fails unless the number of commands equals the number of captions the workflow
passes. A command added to demo/deploy.sh without a caption breaks the recording
only after a full deployment, so check the two here.
"""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def recorded_commands():
    script = (ROOT / "demo/deploy.sh").read_text(encoding="utf-8")
    return [line for line in script.splitlines() if re.match(r"^run\s+\S", line)]


def workflow_captions():
    workflow = (ROOT / ".github/workflows/demo.yaml").read_text(encoding="utf-8")
    step = workflow.split("- name: Render the recorded deployment", 1)[1].split("\n      - name:", 1)[0]
    return re.findall(r'^\s*"(\d+)\. [^"]*::\d+"', step, flags=re.M)


class DemoDeployRecordingTests(unittest.TestCase):
    def test_script_records_one_command_per_workflow_caption(self):
        commands, captions = recorded_commands(), workflow_captions()
        self.assertEqual(captions, ["1", "2", "3", "4"])
        self.assertEqual(len(commands), len(captions), commands)

    def test_header_lists_the_same_number_of_steps(self):
        script = (ROOT / "demo/deploy.sh").read_text(encoding="utf-8")
        header = script.split("set -euo pipefail", 1)[0]
        self.assertEqual(len(re.findall(r"^#   \d+\. ", header, flags=re.M)), len(recorded_commands()))

    def test_pepr_chart_is_still_built_before_the_package(self):
        script = (ROOT / "demo/deploy.sh").read_text(encoding="utf-8")
        self.assertLess(script.index("bash pepr/build.sh"), script.index("uds zarf package create"))


if __name__ == "__main__":
    unittest.main()
