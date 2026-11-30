/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { randomUUID } from 'node:crypto';
import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { FileUserApi } from '../../src/api/FileUserApi.js';
import { PluginApi } from '../../src/api/PluginApi.js';
import { UNMAPPED_PATH, rejectedWriteStatuses } from '../../src/config.js';
import { missionRoutesPatched } from '../../src/patches.js';
import { clusterMode } from '../../src/deployment.js';
import { uniqueId } from '../../src/unique.js';

const body = async <T>(response: { json(): Promise<unknown> }): Promise<T> =>
  ((await response.json()) as { data: T }).data;

/**
 * Users made in bulk, moved between groups, and removed. Runs with either
 * login: the admin makes the users and never signs in as them.
 */
test.describe.serial('Bulk user journey @api @crud @fileuser', () => {
  // Letters and digits only: the expression is also the user name pattern.
  const stem = `e2eb${randomUUID().replace(/-/g, '').slice(0, 8)}`;
  const users = [`${stem}1`, `${stem}2`];
  const group = uniqueId('e2e-bulk');
  const second = uniqueId('e2e-bulk2');

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    for (const user of users) await new FileUserApi(client).remove(user).catch(() => {});
    await client.dispose();
  });

  test('an expression without [N] is refused', async ({ api }) => {
    const res = await api.post('/user-management/api/new-users', { usernameExpression: stem, startN: 1, endN: 2, groupList: [group] });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test('CREATE two users from one expression, each with a generated password', async ({ api }) => {
    const res = await api.post('/user-management/api/new-users', {
      usernameExpression: `${stem}[N]`, startN: 1, endN: 2, groupList: [group], groupListIN: [], groupListOUT: [],
    });
    expect(res.status(), await res.text()).toBe(200);
    const created = (await res.json()) as { username: string; password: string }[];
    expect(created.map(u => u.username)).toEqual(users);
    expect(new Set(created.map(u => u.password)).size).toBe(2);
    for (const user of users) {
      const groups = (await (await new FileUserApi(api).getGroups(user)).json()) as { groupList: string[] };
      expect(groups.groupList).toEqual([group]);
    }
  });

  test('UPDATE a group by naming its members adds the group to that user only', async ({ api }) => {
    const res = await api.put('/user-management/api/update-group-users', {
      groupname: second, usersInGroupList: [users[0]], usersInGroupListIN: [], usersInGroupListOUT: [],
    });
    expect(res.status(), await res.text()).toBe(200);
    const files = new FileUserApi(api);
    expect(((await (await files.getGroups(users[0])).json()) as { groupList: string[] }).groupList.sort()).toEqual([group, second].sort());
    expect(((await (await files.getGroups(users[1])).json()) as { groupList: string[] }).groupList).toEqual([group]);

    const unknown = await api.put('/user-management/api/update-group-users', {
      groupname: second, usersInGroupList: [uniqueId('e2e-nouser')], usersInGroupListIN: [], usersInGroupListOUT: [],
    });
    expect(unknown.status()).toBe(400);
  });

  test("an administrator can set another user's active groups", async ({ api }) => {
    const res = await api.put('/Marti/api/groups/activeForce', [{ name: second, direction: 'IN', active: true }], { username: users[0] });
    expect(res.status()).toBe(200);
  });

  test('DELETE both users', async ({ api }) => {
    for (const user of users) expect((await new FileUserApi(api).remove(user)).status(), user).toBe(200);
  });
});

test.describe('Mission delete by guid @api @crud @missions', () => {
  test('a mission is removed through the collection route with its guid', async ({ api }) => {
    const name = uniqueId('e2e-byguid');
    const creatorUid = 'e2e-byguid-creator';
    const created = await api.put(`/Marti/api/missions/${name}`, undefined, { creatorUid, tool: 'public' });
    expect(created.status()).toBe(201);
    const guid = (await body<{ guid: string }[]>(created))[0].guid;
    const res = await api.delete('/Marti/api/missions', { guid, creatorUid, deepDelete: true });
    expect(res.status(), await res.text()).toBe(200);
    expect((await body<{ name: string }[]>(res))[0].name).toBe(name);
    expect([404, 410]).toContain((await api.get(`/Marti/api/missions/${name}`)).status());
  });

});

/**
 * A map layer that belongs to a mission. The route takes creatorUid in the
 * query string but does not copy it onto the layer, and the database requires
 * it, so a body without creatorUid is a 500 with an empty message. With it in
 * the body the layer is created, edited and removed.
 */
test.describe.serial('Mission map layer journey @api @crud @missions', () => {
  const name = uniqueId('e2e-mml');
  const creatorUid = 'e2e-mml-creator';
  const base = `/Marti/api/missions/${name}`;
  const layer = { name: 'e2e-layer', type: 'WMS', url: 'https://example.invalid/wms', enabled: true };
  let guid = '';
  let uid = '';

  const layers = async (api: ApiClient) =>
    (await body<{ mapLayers: { uid: string; name: string }[] }[]>(await api.get(base)))[0].mapLayers;

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await client.delete(base, { creatorUid, deepDelete: true }).catch(() => {});
    await client.dispose();
  });

  test('CREATE needs creatorUid in the body as well as the query', async ({ api }) => {
    const created = await api.put(base, undefined, { creatorUid, tool: 'public' });
    expect(created.status()).toBe(201);
    guid = (await body<{ guid: string }[]>(created))[0].guid;

    expect((await api.post(`${base}/maplayers`, layer, { creatorUid })).status()).toBe(500);
    const res = await api.post(`${base}/maplayers`, { ...layer, creatorUid }, { creatorUid });
    expect(res.status(), await res.text()).toBe(200);
    uid = (await body<{ uid: string }>(res)).uid;
    expect((await layers(api)).map(l => l.uid)).toEqual([uid]);
  });

  test('UPDATE renames the layer', async ({ api }) => {
    const res = await api.put(`${base}/maplayers`, { ...layer, uid, name: 'e2e-layer-renamed', creatorUid }, { creatorUid });
    expect(res.status(), await res.text()).toBe(200);
    expect((await body<{ name: string }>(res)).name).toBe('e2e-layer-renamed');
  });

  test('the routes by guid create and update a second layer', async ({ api }) => {
    const byGuid = `/Marti/api/missions/guid/${guid}/maplayers`;
    const res = await api.post(byGuid, { ...layer, name: 'e2e-second', creatorUid }, { creatorUid });
    expect(res.status(), await res.text()).toBe(200);
    const second = (await body<{ uid: string }>(res)).uid;
    const renamed = await api.put(byGuid, { ...layer, uid: second, name: 'e2e-second-renamed', creatorUid }, { creatorUid });
    expect(renamed.status()).toBe(200);
    expect((await body<{ name: string }>(renamed)).name).toBe('e2e-second-renamed');
  });

  test('DELETE removes the layer where the route patch is present', async ({ api }) => {
    // Unpatched 5.7-RELEASE-14 answers 500 here: two handlers claim the path.
    const res = await api.delete(`${base}/maplayers/${uid}`, { creatorUid });
    expect(res.status()).toBe(missionRoutesPatched ? 200 : 500);
    if (missionRoutesPatched) {
      expect((await body<{ type: string }[]>(await api.get(`${base}/changes`))).map(c => c.type)).toContain('REMOVE_CONTENT');
    }
  });
});

/**
 * Single calls to the operations nothing else reaches. Most answer for a
 * feature this deployment does not configure (LDAP, e-mail registration, XMPP),
 * and the test records what an unconfigured server says.
 */
test.describe('Operations behind features that are not configured @api @leftovers', () => {
  test('LDAP group lookups fail or come back empty without a directory', async ({ api }) => {
    // 500 with no directory section at all; 200 with an empty prefix once the
    // configuration-write journey has left an empty section behind.
    const prefix = await api.get('/Marti/api/groupprefix');
    expect([200, 500]).toContain(prefix.status());
    if (prefix.status() === 200) expect(await body(prefix)).toBe('');
    expect((await api.get('/Marti/api/groups', { groupNameFilter: 'e2e' })).status()).toBe(500);
    const members = await api.get('/Marti/api/groups/members', { groupNameFilter: 'e2e' });
    expect(members.status()).toBe(200);
    expect(await body(members)).toBe(0);
    // The connection test has no directory to reach either way.
    const probe = await api.post('/Marti/api/authentication/config');
    expect(probe.status()).toBe(500);
    expect(await body(probe)).toBe('Auth config testing failed');
  });

  test('e-mail registration is closed', async ({ api }) => {
    const pending = await api.get('/register/admin/users');
    expect(pending.status()).toBe(200);
    expect(await pending.json()).toEqual([]);
    expect((await api.get(`/register/token/${uniqueId('e2e-notoken')}`)).status()).toBe(403);
    expect((await api.post('/register/user', undefined, { emailAddress: 'e2e@example.invalid', token: 'e2e' })).status()).toBe(403);
    expect((await api.post('/register/admin/invite', undefined, { emailAddress: 'e2e@example.invalid', group: 'e2e' })).status()).toBe(500);
  });

  test('XMPP file transfer and the token page are forbidden', async ({ api }) => {
    const path = `/Marti/api/xmpp/transfer/${uniqueId('e2e-xmpp')}/e2e.txt`;
    expect((await api.putRaw(path, Buffer.from('e2e'), 'application/octet-stream')).status()).toBe(403);
    expect((await api.get(path)).status()).toBe(403);
    expect((await api.get('/token/access')).status()).toBe(403);
  });

  test('the legacy version route and missing files answer with an error, not a hang', async ({ api }) => {
    expect((await api.get('/Marti/api/ver')).status()).toBe(500);
    expect((await api.get('/Marti/api/iconimage', { cotType: 'a-f-G' })).status()).toBe(404);
    expect((await api.get(`/Marti/api/icon/${uniqueId('e2e-noset')}/group/dot.png`)).status()).toBe(404);
    const profile = `/Marti/api/device/profile/${uniqueId('e2e-noprofile')}/missionpackage`;
    expect((await api.get(profile)).status()).toBe(500);
    // HEAD answers 200 for the same profile the GET fails on.
    expect((await api.head(profile)).status()).toBe(200);
  });

  test('a polygon search over data feeds takes its points in the request body', async ({ api }) => {
    const res = await api.getWithBody('/Marti/api/datafeeds/bounds/polygon', ['0,0', '0,1', '1,1', '0,0']);
    expect(res.status()).toBe(200);
    expect(Array.isArray(await body(res))).toBe(true);
  });

  test('per-client calls for a client that is not connected', async ({ api }) => {
    const uid = uniqueId('e2e-noclient');
    expect((await api.post(`/Marti/api/subscriptions/incognito/${uid}`)).status()).toBe(200);
    expect((await api.delete(`/Marti/api/subscriptions/${uid}/filter`)).status()).toBe(500);
  });

  test('starting every plugin with none loaded reports true and loads none', async ({ api }) => {
    const plugins = new PluginApi(api);
    expect(await body(await plugins.setAllStarted(true))).toBe(true);
    expect(await body(await plugins.list())).toEqual([]);
  });

  test('logout answers without a session to end', async ({ anonApi }) => {
    const res = await anonApi.post('/logout');
    // The deployed package's web connector refuses every anonymous write with
    // 405 before routing it; see rejectedWriteStatuses.
    const control = (await anonApi.post(UNMAPPED_PATH)).status();
    expect([200, 302, ...rejectedWriteStatuses(control)]).toContain(res.status());
  });
});

/**
 * A streaming data feed: an input with a feed attached, made through the
 * routes that address a feed by name. Two things make the create fail with an
 * empty 500 or a bare 400: leaving out anongroup, which the server reads into
 * a primitive, and a name with anything but letters and digits.
 */
test.describe.serial('Streaming data feed journey @api @crud @datafeed', () => {
  const name = `e2esfeed${randomUUID().replace(/-/g, '').slice(0, 8)}`;
  const feed = {
    name, type: 'Streaming', protocol: 'tls', port: 18190, auth: 'X_509', coreVersion: 2,
    tag: ['e2e'], archive: false, anongroup: false, sync: false, filtergroup: ['__ANON__'],
  };
  const base = `/Marti/api/datafeeds/${name}`;
  let uuid = '';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await client.delete(base).catch(() => {});
    await client.dispose();
  });

  test('a feed without anongroup is a 500 and a name with a hyphen is a 400', async ({ api }) => {
    const { anongroup: _omitted, ...withoutAnon } = feed;
    expect((await api.post('/Marti/api/datafeeds', withoutAnon)).status()).toBe(500);
    const hyphen = await api.post('/Marti/api/datafeeds', { ...feed, name: `${name}-x` });
    expect(hyphen.status()).toBe(400);
    expect(await hyphen.text()).toContain('Invalid input name.');
  });

  test('CREATE the feed and READ it by name', async ({ api }) => {
    const created = await api.post('/Marti/api/datafeeds', feed);
    expect(created.status(), await created.text()).toBe(200);
    const read = await api.get(base);
    expect(read.status()).toBe(200);
    const stored = await body<{ uuid: string; tags: string[]; archive: boolean; port: number }>(read);
    expect(stored.tags).toEqual(['e2e']);
    expect(stored.port).toBe(18190);
    uuid = stored.uuid;
  });

  test('UPDATE changes its tags and archive setting', async ({ api }) => {
    const res = await api.put(base, { ...feed, uuid, tag: ['e2e', 'e2e-two'], archive: true });
    if (await clusterMode(api)) {
      // Cluster mode does not save a streaming feed when it is created, so
      // the update finds nothing to change; see clusterMode.
      expect(res.status(), await res.text()).toBe(500);
      expect((await body<{ tags: string[] }>(await api.get(base))).tags).toEqual(['e2e']);
      return;
    }
    expect(res.status(), await res.text()).toBe(200);
    const stored = await body<{ tags: string[]; archive: boolean }>(await api.get(base));
    expect(stored.tags.sort()).toEqual(['e2e', 'e2e-two']);
    expect(stored.archive).toBe(true);
  });

  test('DELETE removes it', async ({ api }) => {
    expect((await api.delete(base)).status()).toBe(200);
    expect((await api.get(base)).status()).toBe(400);
  });
});
