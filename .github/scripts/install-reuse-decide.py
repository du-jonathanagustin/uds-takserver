#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Decide whether a main push may reuse install evidence; fail closed.

This is the consumer side of #419. It reads the per-scenario shadow results of
install-reuse-shadow.py and prints one JSON decision. It changes no workflow
and skips nothing by itself: no workflow calls it yet. Its default answer is
"execute-fresh", and it can only answer "reuse" when every gate below holds.

Gates (all required; every failure is listed, none is skipped):

  event             EVENT_NAME is "push" and GITHUB_REF is refs/heads/main.
  enabled           INSTALL_REUSE_ENABLED is exactly "true". Off by default.
  producer policy   INSTALL_REUSE_PRODUCER_POLICY names POLICY_ID, the owner's
                    explicit acceptance that the curated input manifest is a
                    sufficient producer dependency policy.
  complete set      the three install scenarios are all present, once each,
                    and bound to one tested commit, tree and target commit.
  target            that target commit is the commit being pushed (GITHUB_SHA).
  prospective       every scenario carries a prospective input comparison and
                    its inputs are equal.
  execution class   every scenario carries an execution class comparison and
                    it is equal.
  no other blocker  a scenario result may carry only the four standing policy
                    blockers of the shadow; the gates above are what resolves
                    them. Any other blocker means the evidence is not usable.
  verifier          the evidence this script would hand over is accepted by
                    test-validation-mode.py, the code that will check it.

The standing blockers of the shadow and what resolves each:

  prospective-input-equivalence-not-proven      prospective gate
  execution-class-policy-not-established        execution class gate
  complete-producer-dependency-policy-not-established   producer policy gate
  consumer-enforcement-not-enabled              enabled gate
"""
import argparse
import copy
import importlib.util
import json
import os
from pathlib import Path
import re

POLICY_ID = 'curated-input-manifest-v1'
STANDING_BLOCKERS = frozenset({
    'prospective-input-equivalence-not-proven',
    'execution-class-policy-not-established',
    'complete-producer-dependency-policy-not-established',
    'consumer-enforcement-not-enabled',
})
SHA = re.compile(r'[a-f0-9]{40}')
MAX_RESULT_BYTES = 64 * 1024


def _load(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SHADOW = _load('install_reuse_shadow', 'install-reuse-shadow.py')
MODE = _load('test_validation_mode', 'test-validation-mode.py')


def _fresh(blockers):
    return {'schema_version': 1, 'mode': 'decision', 'decision': 'execute-fresh',
            'reuse_authorized': False, 'blockers': list(blockers), 'evidence': None}


def _environment_blockers(env):
    blockers = []
    if env.get('EVENT_NAME') != 'push' or env.get('GITHUB_REF') != 'refs/heads/main':
        blockers.append('not-a-push-to-main')
    if env.get('INSTALL_REUSE_ENABLED') != 'true':
        blockers.append('reuse-disabled')
    if env.get('INSTALL_REUSE_PRODUCER_POLICY') != POLICY_ID:
        blockers.append('producer-dependency-policy-not-accepted')
    if not SHA.fullmatch(env.get('GITHUB_SHA') or ''):
        blockers.append('pushed-commit-unknown')
    return blockers


def _entry_blockers(entry):
    """What stops one per-scenario shadow result from being relied on."""
    if not isinstance(entry, dict):
        return ['scenario-entry-malformed']
    found = []
    if not isinstance(entry.get('prospective_comparison'), dict):
        found.append('prospective-comparison-missing')
    elif entry['prospective_comparison'].get('inputs_equal') is not True:
        found.append('prospective-inputs-differ')
    if not isinstance(entry.get('execution_class_comparison'), dict):
        found.append('execution-class-comparison-missing')
    elif entry['execution_class_comparison'].get('execution_class_equal') is not True:
        found.append('execution-class-differs')
    listed = entry.get('blockers')
    if not isinstance(listed, list) or not all(type(item) is str for item in listed):
        found.append('scenario-blockers-malformed')
    elif set(listed) - STANDING_BLOCKERS:
        found.append('scenario-has-unresolved-blocker')
    return found


def decide(results, env):
    """Return the decision for these per-scenario shadow results. Never raises."""
    try:
        blockers = _environment_blockers(env)
        if not isinstance(results, list) or not 1 <= len(results) <= len(MODE.REQUIRED_INSTALL_SCENARIOS):
            return _fresh(blockers + ['scenario-set-empty-or-oversized'])
        for entry in results:
            for reason in _entry_blockers(entry):
                if reason not in blockers:
                    blockers.append(reason)
        summary = SHADOW.evaluate_scenario_set(results)
        if not summary.get('set_qualified'):
            blockers.extend(item for item in summary.get('blockers', [])
                            if item not in STANDING_BLOCKERS and item not in blockers)
            blockers.append('scenario-set-unqualified')
        elif not summary.get('complete_install_set'):
            blockers.append('scenario-set-incomplete')
        else:
            preview = summary['verifier_preview']
            if any(item.get('target_commit') != env.get('GITHUB_SHA') for item in preview['scenarios']):
                blockers.append('target-is-not-the-pushed-commit')
        if blockers:
            return _fresh(blockers)
        evidence = copy.deepcopy(summary['verifier_preview'])
        evidence['reuse_authorized'] = True
        try:
            MODE.parse_reused_install_evidence('push', 'false', 'none', evidence)
        except ValueError:
            return _fresh(['verifier-rejected-evidence'])
        return {'schema_version': 1, 'mode': 'decision', 'decision': 'reuse',
                'reuse_authorized': True, 'blockers': [], 'evidence': evidence}
    except Exception:  # fail closed on anything unforeseen; never leak the cause
        return _fresh(['decision-internal-error'])


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--scenario-set', nargs='+', type=Path, required=True,
                        help='Per-scenario shadow JSON files from install-reuse-shadow.py (1 to 3)')
    args = parser.parse_args()
    try:
        if not 1 <= len(args.scenario_set) <= len(MODE.REQUIRED_INSTALL_SCENARIOS):
            raise ValueError('scenario-set-empty-or-oversized')
        results = [json.loads(SHADOW.bounded_file(path, MAX_RESULT_BYTES), object_pairs_hook=SHADOW.unique_fields)
                   for path in args.scenario_set]
        decision = decide(results, os.environ)
    except (OSError, ValueError, TypeError, KeyError, AttributeError, RecursionError, SHADOW.Unavailable):
        decision = _fresh(_environment_blockers(os.environ) + ['scenario-set-input-unavailable'])
    print(json.dumps(decision, sort_keys=True))


if __name__ == '__main__':
    main()
