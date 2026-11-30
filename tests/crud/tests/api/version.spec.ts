/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { operations, takVersion } from '../../src/openapi.js';
import { recordedVersions } from '../../src/version.js';

/**
 * VERSION AWARENESS. Everything else in tests/api/ is generated from a snapshot
 * of the API surface recorded at `tests/crud/openapi/<tak-version>.json`. This file is
 * the only thing that checks the snapshot still describes the server actually
 * answering, and it is what stops the rest of the suite from passing over a gap.
 *
 * Without it the suite was version-blind three ways: nothing ever re-read
 * /v3/api-docs, the snapshot names no version (springdoc stamps a literal "v0"),
 * and e2e.yml picks the container with `oras repo tags ... | sort -V | tail -1`
 * -- newest published -- so the server floated while the spec stayed pinned.
 *
 * Both assertions FAIL rather than warn. A drifted surface is not a nuisance: it
 * means every other spec in this directory is testing a server that no longer
 * exists, and the fix (re-record) is mechanical.
 */

/**
 * `5.7-RELEASE-14` and `5.7-release-14` are the same version written two ways.
 * Some builds report a trailing `-HEAD` from their version endpoint; that is
 * the same release.
 */
const normalise = (v: string): string => v.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const releaseId = (v: string): string => normalise(v).replace(/-head$/, '');

/** "GET /Marti/api/version" — the comparable identity of an operation. */
const opKeys = (paths: Record<string, Record<string, unknown>>): Set<string> => {
  const methods = ['get', 'post', 'put', 'delete', 'patch'];
  const out = new Set<string>();
  for (const [path, item] of Object.entries(paths ?? {})) {
    for (const m of methods) if (item?.[m]) out.add(`${m.toUpperCase()} ${path}`);
  }
  return out;
};

test.describe('version awareness @api @version', () => {
  test('the recorded surface belongs to a known version', () => {
    expect(
      recordedVersions(),
      'no API surface is recorded in tests/crud/openapi/ at all',
    ).not.toHaveLength(0);
    expect(recordedVersions()).toContain(takVersion);
    console.log(`testing TAK ${takVersion} against ${operations().length} recorded operations`);
  });

  test('the live server reports the version under test', async ({ api }) => {
    const res = await api.get('/Marti/api/version');
    expect(res.status(), 'GET /Marti/api/version should answer for an authenticated caller').toBe(200);
    const live = (await res.text()).trim();
    expect(
      releaseId(live),
      `server reports "${live}" but this run expects TAK ${takVersion}. ` +
        `Point the run at the right server, or select the matching recorded surface ` +
        `with TAK_VERSION=<version> (recorded: ${recordedVersions().join(', ')}).`,
    ).toBe(releaseId(takVersion));
  });

  test('the live API surface has not drifted from the recorded one', async ({ api }) => {
    const res = await api.get('/v3/api-docs');
    expect(res.status(), 'GET /v3/api-docs should answer for an authenticated caller').toBe(200);

    const live = opKeys(((await res.json()) as { paths: Record<string, Record<string, unknown>> }).paths);
    const recorded = new Set(operations().map((o) => `${o.method.toUpperCase()} ${o.path}`));

    const added = [...live].filter((k) => !recorded.has(k)).sort();
    const removed = [...recorded].filter((k) => !live.has(k)).sort();

    // A single message naming both directions: re-recording is one action, so
    // reporting one half at a time would just cost a second run to find the rest.
    const detail =
      `API surface drift against tests/crud/openapi/${takVersion}.json ` +
      `(recorded ${recorded.size} ops, live ${live.size}).\n` +
      (added.length ? `  ONLY ON THE SERVER (${added.length}):\n${added.map((k) => `    + ${k}`).join('\n')}\n` : '') +
      (removed.length ? `  ONLY IN THE SNAPSHOT (${removed.length}):\n${removed.map((k) => `    - ${k}`).join('\n')}\n` : '') +
      `  Re-record with: tests/crud/scripts/record-openapi.sh ${takVersion}`;

    expect(added, detail).toHaveLength(0);
    expect(removed, detail).toHaveLength(0);
  });
});
