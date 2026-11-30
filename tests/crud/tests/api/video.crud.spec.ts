/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { VideoApi, type VideoConnection } from '../../src/api/VideoApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for a Video Connection, run as an ordered lifecycle: a
 * real connection is created on the server, read back, listed, updated, deleted,
 * and confirmed gone — the shape of an operator managing a video feed. Serial so
 * each step builds on the last; the unique uuid makes the journey repeatable and
 * parallel-safe, and afterAll guarantees no orphan is left behind even if a step
 * fails. Every assertion matches behaviour observed live: writes answer 200 with
 * an empty body, reads answer 200 with the connection, and a read after delete is
 * 404 Not Found.
 */
test.describe.serial('Video connection CRUD journey @api @crud @video', () => {
  const uid = uniqueId('e2e-video');
  const feedUrl = 'rtsp://192.168.1.10:554/stream';

  const connection: VideoConnection = {
    uuid: uid,
    alias: 'e2e video alias',
    active: true,
    feeds: [{ uuid: `${uid}-feed`, alias: 'e2e feed', active: true, url: feedUrl }],
  };

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new VideoApi(client).remove(uid).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 200', async ({ api }) => {
    const res = await new VideoApi(api).create(connection);
    expect(res.status(), await res.text()).toBe(200);
  });

  test('READ returns the created connection', async ({ api }) => {
    const res = await new VideoApi(api).get(uid);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.uuid).toBe(uid);
    expect(body.alias).toBe('e2e video alias');
    expect(body.active).toBe(true);
    expect(body.feeds[0].url).toBe(feedUrl);
  });

  test('LIST includes the connection', async ({ api }) => {
    const res = await new VideoApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.videoConnections.map((c: { uuid: string }) => c.uuid)).toContain(uid);
  });

  test('UPDATE persists new alias, active flag and classification', async ({ api }) => {
    const video = new VideoApi(api);
    const put = await video.update(uid, {
      ...connection,
      alias: 'e2e video UPDATED',
      active: false,
      classification: 'UNCLASSIFIED',
    });
    expect(put.status()).toBe(200);
    // The server caches video reads for a moment, so a read straight after a
    // write can return the old record. Seen as an intermittent failure on a
    // freshly started server.
    await expect
      .poll(async () => (await (await video.get(uid)).json()).alias, { timeout: 15_000, intervals: [200, 400, 800, 1600] })
      .toBe('e2e video UPDATED');
    const body = await (await video.get(uid)).json();
    expect(body.alias).toBe('e2e video UPDATED');
    expect(body.active).toBe(false);
    expect(body.classification).toBe('UNCLASSIFIED');
  });

  test('DELETE removes the connection', async ({ api }) => {
    const res = await new VideoApi(api).remove(uid);
    expect(res.status()).toBe(200);
  });

  test('READ after delete is 404 Not Found', async ({ api }) => {
    const video = new VideoApi(api);
    await expect
      .poll(async () => (await video.get(uid)).status(), { timeout: 15_000, intervals: [200, 400, 800, 1600] })
      .toBe(404);
  });
});
