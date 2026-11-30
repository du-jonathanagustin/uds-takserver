/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Which TAK Server version this run is testing, and which recorded API surface
 * that selects.
 *
 * WHY THIS EXISTS. The suite used to read one unversioned `openapi.json`. That
 * made it silently version-BLIND in three ways at once:
 *
 *   1. The snapshot was never re-recovered. Nothing fetched /v3/api-docs at
 *      runtime, so an endpoint added, removed or renamed by a server upgrade
 *      left `surface.spec.ts` generating cases for the old surface -- and
 *      reporting green over the gap.
 *   2. The snapshot names no version. springdoc emits a default info block of
 *      {"title": "OpenAPI definition", "version": "v0"}, so the file itself
 *      cannot say which server it came from. `openapiVersion` is the OpenAPI
 *      FORMAT version (3.1.0), not TAK's, which is easy to mistake for one.
 *   3. The server under test floats. .github/workflows/e2e.yml picks it with
 *      `oras repo tags .../database | sort -V | tail -1` -- newest published --
 *      while the spec stayed pinned to whenever someone last saved the file.
 *
 * So the version is carried OUT OF BAND, by the snapshot's filename, and is
 * resolved here from one place.
 */

/** Repository root, from this file's location. */
const repoRoot = new URL('../../../', import.meta.url);
const snapshotDir = new URL('../openapi/', import.meta.url);

/**
 * The TAK Server release this repository builds, lower-cased to match the
 * recorded surface's file name. docker-bake.hcl is where the image build takes
 * the upstream tag from, so it is read here instead of being repeated.
 */
export function builtTakVersion(): string {
  const bake = readFileSync(
    fileURLToPath(new URL('.github/container-and-chart/docker/docker-bake.hcl', repoRoot)),
    'utf8',
  );
  const m = bake.match(/variable\s+"TAG"\s*\{\s*default\s*=\s*"([^"]+)"/);
  if (!m) throw new Error('could not read TAG from docker-bake.hcl');
  return m[1].toLowerCase();
}

export function recordedVersions(): string[] {
  return readdirSync(fileURLToPath(snapshotDir))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''))
    .sort();
}

/**
 * The version under test. TAK_VERSION wins (so a run can be pointed at any
 * recorded surface); otherwise the tag docker-bake.hcl builds, so the default is
 * "whatever this repository currently deploys" rather than a second constant
 * that can drift away from it.
 */
export const takVersion: string = process.env.TAK_VERSION?.trim().toLowerCase() || builtTakVersion();

/** Absolute path of the recorded surface for `takVersion`. */
export function snapshotPath(version: string = takVersion): string {
  const path = fileURLToPath(new URL(`${version}.json`, snapshotDir));
  if (!existsSync(path)) {
    throw new Error(
      `no recorded API surface for TAK ${version}.\n` +
        `  recorded: ${recordedVersions().join(', ') || '(none)'}\n` +
        `  record it with: tests/crud/scripts/record-openapi.sh ${version}\n` +
        `  or select an existing one with TAK_VERSION=<version>.`,
    );
  }
  return path;
}
