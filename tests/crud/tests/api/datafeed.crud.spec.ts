/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { DataFeedApi } from '../../src/api/DataFeedApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for a predicate Data Feed, run as an ordered lifecycle:
 * a real feed is created on the server, read back, found in the list, updated,
 * deleted, and confirmed gone — the shape of an operator managing a data feed.
 * Serial so each step builds on the last; the unique name plus the
 * server-assigned uuid make the journey repeatable and parallel-safe, and
 * afterAll guarantees no orphan is left behind even if a step fails.
 *
 * Every status code and body shape asserted here was observed against the live
 * TAK Server (:8446). Notably: create/update/delete all return 200, a read of a
 * missing feed returns 400 (not 404/410), and a feed must carry an explicit
 * filterGroups of ['__ANON__'] to remain readable and deletable by the admin —
 * see DataFeedApi for the recovered contract.
 */
test.describe.serial('Data Feed CRUD journey @api @crud @datafeed', () => {
  const name = uniqueId('e2e-datafeed');
  // Populated by CREATE; the server assigns the uuid used for every later step.
  let uuid = '';

  test.afterAll(async () => {
    if (!uuid) return;
    const client = await ApiClient.createAuthenticated();
    await new DataFeedApi(client).remove(uuid).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 200 and assigns a uuid', async ({ api }) => {
    const res = await new DataFeedApi(api).create(DataFeedApi.feed(name));
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('PredicateDataFeed');
    expect(body.data.name).toBe(name);
    expect(body.data.uuid).toBeTruthy();
    uuid = body.data.uuid;
  });

  test('READ returns the created feed', async ({ api }) => {
    const res = await new DataFeedApi(api).get(uuid);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.uuid).toBe(uuid);
    expect(body.data.name).toBe(name);
    expect(body.data.predicate).toBe('//event');
  });

  test('LIST includes the feed', async ({ api }) => {
    const res = await new DataFeedApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.map((f: { uuid: string }) => f.uuid)).toContain(uuid);
  });

  test('UPDATE persists a new predicate', async ({ api }) => {
    const feeds = new DataFeedApi(api);
    const put = await feeds.update(DataFeedApi.feed(name, { uuid, predicate: '//updated' }));
    expect(put.status()).toBe(200);
    const body = await (await feeds.get(uuid)).json();
    expect(body.data.predicate).toBe('//updated');
  });

  test('DELETE removes the feed', async ({ api }) => {
    const res = await new DataFeedApi(api).remove(uuid);
    expect(res.status()).toBe(200);
  });

  test('READ after delete is 400', async ({ api }) => {
    const res = await new DataFeedApi(api).get(uuid);
    expect(res.status()).toBe(400);
    uuid = ''; // already gone — nothing for afterAll to clean up
  });
});
