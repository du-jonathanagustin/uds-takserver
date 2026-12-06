# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Offline fixtures for the install reuse decision; nothing here runs CI or touches a registry."""
import copy
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / '.github/scripts/install-reuse-decide.py'
SPEC = importlib.util.spec_from_file_location('decide', SCRIPT)
DECIDE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(DECIDE)

TESTED, TREE, TARGET = ('3' * 40, '6' * 40, '4' * 40)
POLICY_BLOCKERS = sorted(DECIDE.STANDING_BLOCKERS)


def environment(**overrides):
    value = {'EVENT_NAME': 'push', 'GITHUB_REF': 'refs/heads/main', 'GITHUB_SHA': TARGET,
             'INSTALL_REUSE_ENABLED': 'true', 'INSTALL_REUSE_PRODUCER_POLICY': DECIDE.POLICY_ID}
    value.update(overrides)
    return {key: item for key, item in value.items() if item is not None}


def entry(scenario='install', arch='amd64', job_id=30, artifact_id=40):
    return {
        'schema_version': 1, 'mode': 'shadow', 'reuse_authorized': False,
        'decision': 'execute-fresh', 'evidence_qualified': True,
        'evidence': {'source_run': 100, 'attempt': 2, 'job_id': job_id, 'artifact_id': artifact_id,
                     'scenario': scenario, 'architecture': arch,
                     'tested_commit': TESTED, 'tested_tree': TREE, 'target_commit': TARGET},
        'prospective_comparison': {'inputs_equal': True, 'reuse_authorized': False},
        'execution_class_comparison': {'execution_class_equal': True, 'reuse_authorized': False},
        'blockers': list(POLICY_BLOCKERS),
    }


def complete():
    return [entry('install', 'amd64', 30, 40), entry('install', 'arm64', 31, 41),
            entry('install-airgap', 'amd64', 32, 42)]


class GateTests(unittest.TestCase):
    def assert_fresh(self, decision, *expected):
        self.assertEqual(decision['decision'], 'execute-fresh')
        self.assertFalse(decision['reuse_authorized'])
        self.assertIsNone(decision['evidence'])
        for reason in expected:
            self.assertIn(reason, decision['blockers'])

    def test_every_gate_holding_authorizes_exactly_what_the_verifier_accepts(self):
        decision = DECIDE.decide(complete(), environment())
        self.assertEqual(decision['decision'], 'reuse')
        self.assertTrue(decision['reuse_authorized'])
        self.assertEqual(decision['blockers'], [])
        parsed = DECIDE.MODE.parse_reused_install_evidence('push', 'false', 'none', decision['evidence'])
        self.assertEqual({(row['scenario'], row['architecture']) for row in parsed},
                         DECIDE.MODE.REQUIRED_INSTALL_SCENARIOS)
        # Both sides of the contract agree that a fully reused push is explained, not counted as fresh.
        self.assertIsNotNone(DECIDE.MODE.verify('push', 'false', 'skipped', 'success', 'success',
                                                 reused_installs=decision['evidence']))

    def test_the_default_environment_never_reuses(self):
        self.assert_fresh(DECIDE.decide(complete(), {}), 'not-a-push-to-main', 'reuse-disabled',
                          'producer-dependency-policy-not-accepted', 'pushed-commit-unknown')

    def test_each_environment_gate_alone_blocks_reuse(self):
        cases = {
            'not-a-push-to-main': [{'EVENT_NAME': 'pull_request'}, {'EVENT_NAME': None},
                                    {'GITHUB_REF': 'refs/heads/other'}, {'GITHUB_REF': 'refs/pull/7/merge'},
                                    {'GITHUB_REF': None}],
            'reuse-disabled': [{'INSTALL_REUSE_ENABLED': 'false'}, {'INSTALL_REUSE_ENABLED': 'True'},
                               {'INSTALL_REUSE_ENABLED': '1'}, {'INSTALL_REUSE_ENABLED': None}],
            'producer-dependency-policy-not-accepted': [{'INSTALL_REUSE_PRODUCER_POLICY': 'other'},
                                                        {'INSTALL_REUSE_PRODUCER_POLICY': ''},
                                                        {'INSTALL_REUSE_PRODUCER_POLICY': None}],
            'pushed-commit-unknown': [{'GITHUB_SHA': 'abc'}, {'GITHUB_SHA': None}, {'GITHUB_SHA': 'F' * 40}],
        }
        for reason, variants in cases.items():
            for variant in variants:
                with self.subTest(reason=reason, variant=variant):
                    self.assert_fresh(DECIDE.decide(complete(), environment(**variant)), reason)

    def test_target_must_be_the_pushed_commit(self):
        self.assert_fresh(DECIDE.decide(complete(), environment(GITHUB_SHA='9' * 40)),
                          'target-is-not-the-pushed-commit')

    def test_partial_and_empty_sets_never_reuse(self):
        self.assert_fresh(DECIDE.decide(complete()[:2], environment()), 'scenario-set-incomplete')
        self.assert_fresh(DECIDE.decide(complete()[:1], environment()), 'scenario-set-incomplete')
        self.assert_fresh(DECIDE.decide([], environment()), 'scenario-set-empty-or-oversized')
        self.assert_fresh(DECIDE.decide(complete() + [entry()], environment()), 'scenario-set-empty-or-oversized')

    def test_duplicate_scenario_is_unqualified(self):
        results = [entry('install', 'amd64', 30, 40), entry('install', 'amd64', 31, 41),
                   entry('install-airgap', 'amd64', 32, 42)]
        self.assert_fresh(DECIDE.decide(results, environment()), 'scenario-set-unqualified')

    def test_commit_or_tree_drift_between_scenarios_is_unqualified(self):
        results = complete()
        results[1]['evidence']['tested_tree'] = '7' * 40
        self.assert_fresh(DECIDE.decide(results, environment()), 'scenario-set-unqualified')

    def test_missing_or_unequal_comparisons_block_each_scenario_independently(self):
        for index in range(3):
            for field, reason in (('prospective_comparison', 'prospective-comparison-missing'),
                                  ('execution_class_comparison', 'execution-class-comparison-missing')):
                with self.subTest(index=index, missing=field):
                    results = complete()
                    del results[index][field]
                    self.assert_fresh(DECIDE.decide(results, environment()), reason)
            with self.subTest(index=index, inputs='differ'):
                results = complete()
                results[index]['prospective_comparison']['inputs_equal'] = False
                self.assert_fresh(DECIDE.decide(results, environment()), 'prospective-inputs-differ')
            with self.subTest(index=index, execution_class='differs'):
                results = complete()
                results[index]['execution_class_comparison']['execution_class_equal'] = False
                self.assert_fresh(DECIDE.decide(results, environment()), 'execution-class-differs')

    def test_any_blocker_other_than_the_four_standing_ones_blocks_reuse(self):
        for extra in ('prospective-inputs-differ', 'evidence-malformed-or-unavailable', 'anything-else'):
            with self.subTest(extra=extra):
                results = complete()
                results[2]['blockers'] = [extra] + results[2]['blockers']
                self.assert_fresh(DECIDE.decide(results, environment()), 'scenario-has-unresolved-blocker')
        results = complete()
        results[0]['blockers'] = 'not-a-list'
        self.assert_fresh(DECIDE.decide(results, environment()), 'scenario-blockers-malformed')
        results = complete()
        results[0].pop('blockers')
        self.assert_fresh(DECIDE.decide(results, environment()), 'scenario-blockers-malformed')

    def test_an_entry_that_claims_authorization_is_not_trusted(self):
        for field, value in (('reuse_authorized', True), ('decision', 'reuse'), ('evidence_qualified', False),
                             ('mode', 'enforce'), ('schema_version', 2)):
            with self.subTest(field=field):
                results = complete()
                results[1][field] = value
                self.assert_fresh(DECIDE.decide(results, environment()), 'scenario-set-unqualified')

    def test_garbage_input_fails_closed_without_raising(self):
        for garbage in (None, 'x', 7, {}, [None], [[]], ['x'], [{}], [{'evidence': 1}], [{'blockers': None}] * 3):
            with self.subTest(garbage=repr(garbage)[:30]):
                decision = DECIDE.decide(garbage, environment())
                self.assert_fresh(decision)
                self.assertTrue(decision['blockers'])

    def test_decide_does_not_mutate_its_input(self):
        results = complete()
        before = copy.deepcopy(results)
        DECIDE.decide(results, environment())
        self.assertEqual(results, before)

    def test_evidence_is_only_present_when_reuse_is_authorized(self):
        self.assertIsNotNone(DECIDE.decide(complete(), environment())['evidence'])
        self.assertIsNone(DECIDE.decide(complete(), environment(INSTALL_REUSE_ENABLED='no'))['evidence'])

    def test_a_verifier_that_rejects_the_evidence_blocks_reuse(self):
        original = DECIDE.MODE.parse_reused_install_evidence
        try:
            def refuse(*args, **kwargs):
                raise ValueError('refused')
            DECIDE.MODE.parse_reused_install_evidence = refuse
            self.assert_fresh(DECIDE.decide(complete(), environment()), 'verifier-rejected-evidence')
        finally:
            DECIDE.MODE.parse_reused_install_evidence = original


class CommandTests(unittest.TestCase):
    def run_script(self, files, **extra):
        env = {key: value for key, value in os.environ.items()
               if not key.startswith(('INSTALL_REUSE', 'GITHUB_', 'EVENT_NAME'))}
        env.update(environment(**extra))
        done = subprocess.run([sys.executable, '-B', str(SCRIPT), '--scenario-set', *map(str, files)],
                              env=env, capture_output=True, text=True, check=False, timeout=30)
        self.assertEqual(done.returncode, 0, done.stderr)
        return json.loads(done.stdout)

    def write(self, directory, name, payload):
        path = Path(directory) / name
        path.write_text(payload if isinstance(payload, str) else json.dumps(payload))
        return path

    def test_command_authorizes_a_complete_set_and_prints_only_json(self):
        with tempfile.TemporaryDirectory() as directory:
            files = [self.write(directory, f'{index}.json', item) for index, item in enumerate(complete())]
            decision = self.run_script(files)
        self.assertEqual(decision['decision'], 'reuse')

    def test_command_defaults_to_fresh_and_never_authorizes_malformed_files(self):
        with tempfile.TemporaryDirectory() as directory:
            good = self.write(directory, 'a.json', entry())
            duplicate = self.write(directory, 'b.json', '{"schema_version":1,"schema_version":1}')
            oversized = self.write(directory, 'c.json', ' ' * (DECIDE.MAX_RESULT_BYTES + 1))
            for files in ([duplicate], [oversized], [good, duplicate], [Path(directory) / 'missing.json']):
                with self.subTest(files=[path.name for path in files]):
                    decision = self.run_script(files)
                    self.assertEqual(decision['decision'], 'execute-fresh')
                    self.assertIn('scenario-set-input-unavailable', decision['blockers'])
                    self.assertIsNone(decision['evidence'])

    def test_command_with_no_environment_is_fresh_and_lists_why(self):
        with tempfile.TemporaryDirectory() as directory:
            files = [self.write(directory, f'{index}.json', item) for index, item in enumerate(complete())]
            decision = self.run_script(files, EVENT_NAME='pull_request', INSTALL_REUSE_ENABLED=None)
        self.assertEqual(decision['decision'], 'execute-fresh')
        self.assertIn('not-a-push-to-main', decision['blockers'])
        self.assertIn('reuse-disabled', decision['blockers'])


if __name__ == '__main__':
    unittest.main()
