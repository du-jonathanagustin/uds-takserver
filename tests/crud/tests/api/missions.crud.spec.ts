/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { MissionApi } from '../../src/api/MissionApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for a Mission, run as an ordered lifecycle: a real
 * resource is created on the server, read back, updated, deleted, and confirmed
 * gone — the shape of an operator managing a mission. Serial so each step builds
 * on the last; the unique name makes the journey repeatable and parallel-safe,
 * and afterAll guarantees no orphan is left behind even if a step fails.
 */
test.describe.serial('Mission CRUD journey @api @crud @mission', () => {
  const name = uniqueId('e2e-mission');
  const creatorUid = 'e2e-journey-uid';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new MissionApi(client).remove(name, creatorUid).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 201', async ({ api }) => {
    const res = await new MissionApi(api).create(name, { creatorUid, description: 'journey mission' });
    expect(res.status(), await res.text()).toBe(201);
  });

  test('READ returns the created mission', async ({ api }) => {
    const res = await new MissionApi(api).get(name);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data[0].name).toBe(name);
    expect(body.data[0].description).toBe('journey mission');
  });

  test('LIST includes the mission', async ({ api }) => {
    const res = await new MissionApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.map((m: { name: string }) => m.name)).toContain(name);
  });

  test('UPDATE persists new keywords', async ({ api }) => {
    const missions = new MissionApi(api);
    const put = await missions.setKeywords(name, ['e2e', 'foundry'], creatorUid);
    expect(put.status()).toBe(200);
    const body = await (await missions.get(name)).json();
    expect(body.data[0].keywords).toEqual(expect.arrayContaining(['e2e', 'foundry']));
  });

  test('DELETE removes the mission', async ({ api }) => {
    const res = await new MissionApi(api).remove(name, creatorUid);
    expect(res.status()).toBe(200);
  });

  test('READ after delete is 410 Gone', async ({ api }) => {
    const res = await new MissionApi(api).get(name);
    expect(res.status()).toBe(410);
  });
});
