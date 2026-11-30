/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { MapLayerApi, type MapLayer } from '../../src/api/MapLayerApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for a Map Layer, run as an ordered lifecycle: a real
 * layer is created on the server, read back, updated, deleted, and confirmed
 * gone — the shape of an operator managing a tile/overlay source. Serial so each
 * step builds on the last; the unique name makes the journey repeatable and
 * parallel-safe, and afterAll deletes by uid (and re-sweeps by name) so no orphan
 * is ever left behind, even if a middle step throws.
 *
 * Everything asserted here was observed against the live server:
 *   - POST /Marti/api/maplayers        -> 200; server assigns `data.uid` (client uid ignored)
 *   - GET  /Marti/api/maplayers/{uid}  -> 500 on this build (broken; 500s for existing AND missing uid)
 *   - GET  /Marti/api/maplayers/all    -> 200; ApiResponse envelope with `data: MapLayer[]`
 *   - PUT  /Marti/api/maplayers        -> 200; `uid` in body selects the row, bumps modifiedTime
 *   - DELETE /Marti/api/maplayers/{uid} -> 200 with empty body; idempotent
 *
 * Because read-by-uid is broken on this build, the effective read is the /all
 * collection filtered by the uid the create returned — that is also how
 * "verify gone" is proven, since GET-by-uid 500s regardless of existence.
 */
test.describe.serial('MapLayer CRUD journey @api @crud @maplayer', () => {
  const name = uniqueId('e2e-maplayer');
  const creatorUid = 'e2e-journey-uid';
  // Server-assigned on create; shared across the serial steps.
  let uid = '';

  const findByName = async (api: ApiClient, layerName: string): Promise<MapLayer | undefined> => {
    const res = await new MapLayerApi(api).list();
    const body = await res.json();
    return (body.data as MapLayer[]).find((m) => m.name === layerName);
  };

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const layers = new MapLayerApi(client);
    // Delete the uid we captured, then sweep the collection by name in case the
    // capture never happened (e.g. create threw). Either failing is fine.
    if (uid) await layers.remove(uid).catch(() => {});
    const orphan = await findByName(client, name).catch(() => undefined);
    if (orphan?.uid) await layers.remove(orphan.uid).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 200 and assigns a uid', async ({ api }) => {
    const res = await new MapLayerApi(api).create({
      name,
      creatorUid,
      description: 'e2e maplayer initial',
      type: 'WMS',
      url: 'https://example.com/wms',
      enabled: true,
    });
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(body.data.name).toBe(name);
    expect(body.data.description).toBe('e2e maplayer initial');
    expect(body.data.enabled).toBe(true);
    // The server owns the uid — it is generated here, not whatever a client sends.
    expect(typeof body.data.uid).toBe('string');
    expect(body.data.uid.length).toBeGreaterThan(0);
    uid = body.data.uid;
  });

  test('READ by uid is 500 (broken getMapLayerForUid on this build)', async ({ api }) => {
    // Documented live behaviour: this endpoint returns 500 for an existing uid.
    // Coverage for the operation; the real read is exercised via LIST below.
    const res = await new MapLayerApi(api).getByUid(uid);
    expect(res.status()).toBe(500);
  });

  test('LIST includes the created layer (the effective read)', async ({ api }) => {
    const res = await new MapLayerApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    const mine = (body.data as MapLayer[]).find((m) => m.uid === uid);
    expect(mine, 'created layer should appear in /all').toBeTruthy();
    expect(mine!.name).toBe(name);
    expect(mine!.description).toBe('e2e maplayer initial');
    expect(mine!.enabled).toBe(true);
  });

  test('UPDATE persists new fields', async ({ api }) => {
    const layers = new MapLayerApi(api);
    const put = await layers.update({
      uid,
      name,
      creatorUid,
      description: 'e2e maplayer updated',
      type: 'WMS',
      url: 'https://example.com/wms',
      enabled: false,
    });
    expect(put.status(), await put.text()).toBe(200);
    const updated = await put.json();
    expect(updated.data.uid).toBe(uid);
    expect(updated.data.description).toBe('e2e maplayer updated');
    expect(updated.data.enabled).toBe(false);
    // Confirm the change is durable via the collection read.
    const mine = (await (await layers.list()).json()).data.find((m: MapLayer) => m.uid === uid);
    expect(mine.description).toBe('e2e maplayer updated');
    expect(mine.enabled).toBe(false);
  });

  test('DELETE removes the layer', async ({ api }) => {
    const res = await new MapLayerApi(api).remove(uid);
    expect(res.status()).toBe(200);
    expect(await res.text()).toBe('');
  });

  test('VERIFY GONE — the layer no longer appears in /all', async ({ api }) => {
    const res = await new MapLayerApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    const uids = (body.data as MapLayer[]).map((m) => m.uid);
    expect(uids).not.toContain(uid);
    const names = (body.data as MapLayer[]).map((m) => m.name);
    expect(names).not.toContain(name);
  });
});
