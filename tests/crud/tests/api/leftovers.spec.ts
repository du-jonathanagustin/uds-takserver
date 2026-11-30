/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { DataFeedApi } from '../../src/api/DataFeedApi.js';
import { missionRoutesPatched } from '../../src/patches.js';
import { uniqueId } from '../../src/unique.js';

const body = async <T>(response: { json(): Promise<unknown> }): Promise<T> =>
  ((await response.json()) as { data: T }).data;

/**
 * Mission operations the other journeys do not reach. Three of the routes are
 * declared twice in upstream 5.7-RELEASE-14 and answer 500 "Ambiguous handler
 * methods" to every request; the image's mission-route-paths.patch gives each
 * handler its own path. The tests expect the working routes when the patch is
 * in the tree and the 500 when it is not.
 */
test.describe.serial('Mission log entries, data feeds and map layer removal @api @crud @missions', () => {
  const name = uniqueId('e2e-left');
  const creatorUid = 'e2e-left-creator';
  const base = `/Marti/api/missions/${name}`;
  let entryId = '';
  let feedUuid = '';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    if (feedUuid) await new DataFeedApi(client).remove(feedUuid).catch(() => {});
    await client.delete(base, { creatorUid, deepDelete: true }).catch(() => {});
    await client.dispose();
  });

  test('CREATE the mission; a POST to an existing mission returns it', async ({ api }) => {
    expect((await api.put(base, undefined, { creatorUid, tool: 'public' })).status()).toBe(201);
    const again = await api.post(base, undefined, { creatorUid });
    expect(again.status()).toBe(200);
    expect((await body<{ name: string }[]>(again))[0].name).toBe(name);
  });

  test('a log entry is written, read from the mission, and edited', async ({ api }) => {
    const entry = { content: 'first note', creatorUid, missionNames: [name], dtg: '2026-01-01T00:00:00.000Z' };
    const created = await api.post('/Marti/api/missions/logs/entries', entry);
    expect(created.status(), await created.text()).toBe(201);
    entryId = (await body<{ id: string }>(created)).id;

    const log = await body<{ id: string; content: string }[]>(await api.get(`${base}/log`));
    expect(log.map(e => [e.id, e.content])).toEqual([[entryId, 'first note']]);

    const missingId = await api.put('/Marti/api/missions/logs/entries', entry);
    expect(missingId.status()).toBe(400);
    const edited = await api.put('/Marti/api/missions/logs/entries', { ...entry, id: entryId, content: 'second note' });
    expect(edited.status(), await edited.text()).toBe(201);
    expect((await body<{ content: string }>(edited)).content).toBe('second note');
  });

  test('a predicate data feed has no CoT yet, and is not addressable by name', async ({ api }) => {
    const feeds = new DataFeedApi(api);
    const feedName = uniqueId('e2e-left-feed');
    const created = await feeds.create(DataFeedApi.feed(feedName));
    expect(created.status(), await created.text()).toBe(200);
    feedUuid = (await body<{ uuid: string }>(created)).uuid;

    expect(await body(await api.get(`/Marti/api/datafeeds/${feedUuid}/cots_types`))).toEqual([]);
    expect(await body(await api.get(`/Marti/api/datafeeds/${feedUuid}/cots/a-f-G`))).toEqual([]);
    // The routes that take a name are for streaming feeds; a predicate feed is unknown to them.
    expect((await api.get(`/Marti/api/datafeeds/${feedName}`)).status()).toBe(400);
    expect(
      (await api.put(`/Marti/api/datafeeds/${feedName}`, {
        name: feedName, uuid: feedUuid, type: 'Predicate', tags: ['e2e'], archive: false, sync: false, filterGroups: ['__ANON__'],
      })).status(),
    ).toBe(400);
    expect((await api.delete(`/Marti/api/datafeeds/${feedName}`)).status()).toBe(400);
    // Statistics exist only for a feed that has carried traffic. A standalone
    // server answers 500 for one that has not; the deployed package, in
    // cluster mode, answered 200.
    expect([200, 500]).toContain((await api.get(`/Marti/api/datafeeds/stats/${feedUuid}`)).status());
  });

  test('a data feed is added to the mission and removed, by name and by guid', async ({ api }) => {
    const feedsOf = async () =>
      (await body<{ guid: string; feeds?: { uid: string; dataFeedUid: string }[] }[]>(await api.get(base)))[0];
    if (!missionRoutesPatched) {
      // Unpatched 5.7-RELEASE-14: two handlers claim the path, so the server answers 500.
      expect((await api.post(`${base}/feed`, undefined, { creatorUid, dataFeedUid: feedUuid })).status()).toBe(500);
      expect((await feedsOf()).feeds ?? []).toEqual([]);
      return;
    }
    expect((await api.post(`${base}/feed`, undefined, { creatorUid, dataFeedUid: feedUuid })).status()).toBe(200);
    const withFeed = await feedsOf();
    expect(withFeed.feeds!.map(f => f.dataFeedUid)).toEqual([feedUuid]);
    expect((await api.delete(`${base}/feed/${withFeed.feeds![0].uid}`, { creatorUid })).status()).toBe(200);
    expect((await body<{ type: string }[]>(await api.get(`${base}/changes`))).map(c => c.type)).toContain('CREATE_DATA_FEED');

    const byGuid = await api.post(`/Marti/api/missions/guid/${withFeed.guid}/feed`, undefined, { creatorUid, dataFeedUid: feedUuid });
    expect(byGuid.status()).toBe(200);
  });

  test('a mission map layer delete answers by name and by guid', async ({ api }) => {
    const layer = uniqueId('e2e-nolayer');
    const guid = (await body<{ guid: string }[]>(await api.get(base)))[0].guid;
    // Unpatched, the by-name route is one of the doubly-declared paths and the by-guid one does not exist.
    expect((await api.delete(`${base}/maplayers/${layer}`, { creatorUid })).status()).toBe(missionRoutesPatched ? 200 : 500);
    expect((await api.delete(`/Marti/api/missions/guid/${guid}/maplayers/${layer}`, { creatorUid })).status()).toBe(
      missionRoutesPatched ? 200 : 404,
    );
  });

  test('DELETE the mission', async ({ api }) => {
    expect((await api.delete(base, { creatorUid, deepDelete: true })).status()).toBe(200);
  });
});

test.describe('Remaining single calls @api @leftovers', () => {
  test('a bulk group refresh for a user is accepted', async ({ api, creds }) => {
    expect((await api.post('/Marti/api/groups/update', [creds.admin.username])).status()).toBe(200);
  });

  test('the classification banner endpoint answers 200', async ({ api }) => {
    expect((await api.get('/vbm/api/classification')).status()).toBe(200);
  });

  test('a subscription filter needs a body the server can read', async ({ api }) => {
    const res = await api.putText(`/Marti/api/subscriptions/${uniqueId('e2e-nosub')}/filter`, 'not json');
    expect([400, 415, 500]).toContain(res.status());
  });
});
