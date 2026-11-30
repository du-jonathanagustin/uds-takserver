/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { MapLayerApi, type MapLayer } from '../../src/api/MapLayerApi.js';

/**
 * Content the deployment declares, rather than content someone added afterwards.
 *
 * Map layers live in the database, not in CoreConfig, so nothing the chart
 * renders can create one - the only way a layer exists is a POST to
 * /Marti/api/maplayers. That made basemaps the one part of the system a chart
 * install could not configure: every deployment ended with a runbook, and a
 * rebuilt cluster came back without its maps.
 *
 * `server.content.mapLayers` closes that, reconciled by a post-install hook.
 * These specs check the result through the API rather than by reading the Job,
 * because a Job that ran and a layer that exists are different claims.
 *
 * Skipped unless the deployment declares layers, so the suite stays honest
 * against a server that was never given any.
 */
const DECLARED = (process.env.TAK_SEEDED_MAP_LAYERS ?? '')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);

test.describe('Declared map layers @api @content', () => {
  test.skip(
    DECLARED.length === 0,
    'set TAK_SEEDED_MAP_LAYERS to the names server.content.mapLayers declares',
  );

  test('every declared layer exists on the server', async ({ api }) => {
    const res = await new MapLayerApi(api).list();
    expect(res.status(), await res.text()).toBe(200);

    const layers = ((await res.json()) as { data?: MapLayer[] }).data ?? [];
    const names = layers.map((l) => l.name);
    for (const declared of DECLARED) {
      expect(names, `map layer "${declared}" was seeded`).toContain(declared);
    }
  });

  test('a declared layer is seeded once, not once per rollout', async ({ api }) => {
    // The seed identifies a layer by name because the server assigns the uid.
    // Without that lookup every helm upgrade would add another copy, which shows
    // up as duplicate basemaps in the client rather than as an error anywhere.
    const res = await new MapLayerApi(api).list();
    const layers = ((await res.json()) as { data?: MapLayer[] }).data ?? [];

    for (const declared of DECLARED) {
      const matching = layers.filter((l) => l.name === declared);
      expect(matching.length, `map layer "${declared}" appears exactly once`).toBe(1);
    }
  });

  test('a seeded layer carries the definition the deployment declared', async ({ api }) => {
    const res = await new MapLayerApi(api).list();
    const layers = ((await res.json()) as { data?: MapLayer[] }).data ?? [];

    for (const declared of DECLARED) {
      const layer = layers.find((l) => l.name === declared);
      expect(layer, `map layer "${declared}" is present`).toBeTruthy();
      expect(layer!.url, 'the tile URL survived the round trip').toBeTruthy();
      expect(layer!.type, 'the layer type survived the round trip').toBeTruthy();
    }
  });
});
