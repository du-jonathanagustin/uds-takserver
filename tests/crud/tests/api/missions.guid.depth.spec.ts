/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { missionRoutesPatched } from '../../src/patches.js';
import { clusterMode } from '../../src/deployment.js';
import { uniqueId } from '../../src/unique.js';

/**
 * The same depth as missions.depth.spec.ts, through the routes that address a
 * mission by its guid. The two sets of routes are separate handlers in the
 * server, so one passing says nothing about the other.
 */
const body = async <T>(response: { json(): Promise<unknown> }): Promise<T> =>
  ((await response.json()) as { data: T }).data;

test.describe.serial('Mission depth journey by guid @api @crud @missions', () => {
  const name = uniqueId('e2e-gdepth');
  const childName = `${name}-child`;
  const creatorUid = 'e2e-gdepth-creator';
  const subscriber = uniqueId('e2e-gsub');
  const invitee = uniqueId('e2e-ginv');
  const content = Buffer.from(`mission content for ${name}\n`);
  let guid = '';
  let childGuid = '';
  let base = '';
  let hash = '';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    for (const mission of [childName, name]) {
      await client.delete(`/Marti/api/missions/${mission}`, { creatorUid, deepDelete: true }).catch(() => {});
    }
    if (hash) await client.delete(`/Marti/api/files/${hash}`).catch(() => {});
    await client.dispose();
  });

  test('CREATE two missions and read their guids', async ({ api }) => {
    for (const mission of [name, childName]) {
      const res = await api.put(`/Marti/api/missions/${mission}`, undefined, {
        creatorUid,
        tool: 'public',
        defaultRole: 'MISSION_SUBSCRIBER',
      });
      expect(res.status(), await res.text()).toBe(201);
      const created = (await body<{ guid: string }[]>(res))[0];
      expect(created.guid).toMatch(/^[0-9a-f-]{36}$/);
      if (mission === name) guid = created.guid;
      else childGuid = created.guid;
    }
    base = `/Marti/api/missions/guid/${guid}`;
    const upload = await api.postRaw('/Marti/sync/upload', content, 'text/plain', { name: `${name}.txt`, creatorUid });
    hash = ((await upload.json()) as { Hash: string }).Hash;
  });

  test('content is added and removed by guid', async ({ api }) => {
    const added = await api.put(`${base}/contents`, { hashes: [hash] }, { creatorUid });
    expect(added.status(), await added.text()).toBe(200);
    expect((await body<{ contents: { data: { hash: string } }[] }[]>(added))[0].contents.map(c => c.data.hash)).toEqual([hash]);
    const removed = await api.delete(`${base}/contents`, { hash, creatorUid });
    expect(removed.status()).toBe(200);
    // The response is the mission as it was before the removal, so the change
    // log is what shows it happened.
    expect((await body<{ type: string }[]>(await api.get(`${base}/changes`))).map(c => c.type)).toContain('REMOVE_CONTENT');
  });

  test('layers: create, read, rename, nest, delete', async ({ api }) => {
    const make = async (layer: string, type: string) =>
      (await body<{ uid: string }>(await api.put(`${base}/layers`, undefined, { name: layer, type, creatorUid }))).uid;
    const group = await make('e2e-group', 'GROUP');
    const first = await make('e2e-first', 'UID');
    const second = await make('e2e-second', 'UID');

    expect((await body<{ name: string }>(await api.get(`${base}/layers/${group}`))).name).toBe('e2e-group');
    expect((await api.put(`${base}/layers/${group}/name`, undefined, { name: 'e2e-renamed', creatorUid })).status()).toBe(200);
    expect((await api.put(`${base}/layers/parent`, undefined, { layerUid: first, parentUid: group, creatorUid })).status()).toBe(200);
    // Upstream 5.7-RELEASE-14 declares two handlers for the reorder path and
    // answers 500; the image's mission-route-paths.patch separates them.
    const move = await api.put(`${base}/layers/${second}/position`, undefined, { afterUid: group, creatorUid });
    expect(move.status()).toBe(missionRoutesPatched ? 200 : 500);
    if (missionRoutesPatched) {
      const byName = await api.put(`/Marti/api/missions/${name}/layers/${second}/position`, undefined, { afterUid: group, creatorUid });
      expect(byName.status()).toBe(200);
    }

    const layers = await body<{ name: string; mission_layers?: { name: string }[] }[]>(await api.get(`${base}/layers`));
    expect(layers.map(l => l.name).sort()).toEqual(['e2e-renamed', 'e2e-second']);
    expect(layers.find(l => l.name === 'e2e-renamed')!.mission_layers!.map(l => l.name)).toEqual(['e2e-first']);

    for (const uid of [first, second, group]) {
      expect((await api.delete(`${base}/layers`, { uid, creatorUid })).status()).toBe(200);
    }
    expect(await body(await api.get(`${base}/layers`))).toEqual([]);
  });

  const subscribersLeft = async (api: ApiClient) =>
    (await clusterMode(api)) ? [creatorUid, subscriber].sort() : [creatorUid];

  test('subscription and role by guid', async ({ api }) => {
    // In cluster mode this waits twice for a client that is not connected.
    test.setTimeout(120_000);
    const created = await api.put(`${base}/subscription`, undefined, { uid: subscriber });
    expect(created.status(), await created.text()).toBe(201);
    expect((await body<{ clientUid: string }>(await api.get(`${base}/subscription`, { uid: subscriber }))).clientUid).toBe(subscriber);
    expect((await body<string[]>(await api.get(`${base}/subscriptions`))).sort()).toEqual([creatorUid, subscriber].sort());

    expect((await api.put(`${base}/role`, undefined, { clientUid: subscriber, role: 'MISSION_READONLY_SUBSCRIBER' })).status()).toBe(403);
    expect((await api.put(`${base}/role`, undefined, { clientUid: subscriber, role: 'MISSION_OWNER' })).status()).toBe(200);
    const roles = await body<{ clientUid: string; role: { type: string } }[]>(await api.get(`${base}/subscriptions/roles`));
    expect(roles.find(r => r.clientUid === subscriber)!.role.type).toBe('MISSION_OWNER');
    expect((await body<{ type: string }>(await api.get(`${base}/role`))).type).toBe('MISSION_OWNER');

    expect((await api.delete(`${base}/subscription`, { uid: subscriber, disconnectOnly: false })).status()).toBe(200);
    // Cluster mode answers 200 and keeps a client that is not connected.
    expect((await body<string[]>(await api.get(`${base}/subscriptions`))).sort()).toEqual(await subscribersLeft(api));
  });

  test('bulk subscription invites a client that is not yet subscribed', async ({ api }) => {
    // The server calls this inviteOrUpdate: a subscriber gets the role, anyone
    // else gets an invitation carrying it.
    const invitees = async () => (await body<{ invitee: string }[]>(await api.get(`${base}/invitations`))).map(i => i.invitee);
    const byGuid = uniqueId('e2e-gbulk');
    const byName = uniqueId('e2e-nbulk');
    const entry = (clientUid: string) => [{ clientUid, role: { type: 'MISSION_SUBSCRIBER' } }];
    expect((await api.post(`${base}/subscription`, entry(byGuid), { creatorUid })).status()).toBe(200);
    expect((await api.post(`/Marti/api/missions/${name}/subscription`, entry(byName), { creatorUid })).status()).toBe(200);
    expect((await invitees()).sort()).toEqual([byGuid, byName].sort());
    expect((await body<string[]>(await api.get(`${base}/subscriptions`))).sort()).toEqual(await subscribersLeft(api));

    const missing = await api.post(`${base}/subscription`, [{ clientUid: byGuid }], { creatorUid });
    expect(missing.status()).toBe(400);
    for (const client of [byGuid, byName]) {
      expect((await api.delete(`${base}/invite/clientUid/${client}`, { creatorUid })).status()).toBe(200);
    }
    expect(await invitees()).toEqual([]);
  });

  test('invitation by guid is made, listed and withdrawn', async ({ api }) => {
    const invite = await api.put(`${base}/invite/clientUid/${invitee}`, undefined, { creatorUid, role: 'MISSION_SUBSCRIBER' });
    expect(invite.status(), await invite.text()).toBe(200);
    expect((await body<{ invitee: string }[]>(await api.get(`${base}/invitations`))).map(i => i.invitee)).toEqual([invitee]);
    expect((await api.delete(`${base}/invite/clientUid/${invitee}`, { creatorUid })).status()).toBe(200);
    expect(await body(await api.get(`${base}/invitations`))).toEqual([]);
    expect((await api.post(`${base}/invite`, undefined, { creatorUid })).status()).toBe(400);
    expect((await api.post(`${base}/invite`, undefined, { creatorUid, contacts: invitee })).status()).toBe(200);
  });

  test('external data by guid is added, changed and removed', async ({ api }) => {
    const uid = uniqueId('e2e-gext');
    const added = await api.post(
      `${base}/externaldata`,
      { uid, name: 'e2e external', tool: 'e2e', urlData: 'https://example.invalid/data', urlView: 'https://example.invalid/view', notes: 'e2e' },
      { creatorUid },
    );
    expect(added.status(), await added.text()).toBe(201);
    expect((await api.post(`${base}/externaldata/${uid}/change`, 'token', { creatorUid, notes: 'changed' })).status()).toBe(200);
    expect((await api.delete(`${base}/externaldata/${uid}`, { creatorUid, notes: 'removed' })).status()).toBe(200);
    expect((await api.delete(`${base}/externaldata/${uid}`, { creatorUid, notes: 'again' })).status()).toBe(404);
  });

  test('password, expiration and the read views by guid', async ({ api }) => {
    expect((await api.put(`${base}/expiration`, undefined, { expiration: 4102444800 })).status()).toBe(200);
    expect((await api.put(`${base}/password`, undefined, { password: 'E2e-Mission-Pass-1', creatorUid })).status()).toBe(200);
    expect((await api.delete(`${base}/password`, { creatorUid })).status()).toBe(200);
    expect((await api.get(`${base}/changes`)).status()).toBe(200);
    // Cluster mode keeps the subscribers the journey could not remove and
    // lists each as a contact with no client details.
    const contacts = (await (await api.get(`${base}/contacts`)).json()) as { uid: string }[];
    if (await clusterMode(api)) expect(contacts.every(c => c.uid === '')).toBe(true);
    else expect(contacts).toEqual([]);
    expect(await (await api.get(`${base}/cot`)).text()).toContain('<events');
    expect(await (await api.get(`${base}/kml`)).text()).toContain('<kml');
    // A send to a contact that is not connected is 200 by name and 500 by guid
    // on this version. The difference is pinned, not endorsed.
    const sent = await api.post(`${base}/send`, undefined, { contacts: uniqueId('e2e-nobody') });
    expect(sent.status()).toBe(500);
  });

  test('parent and child by guid', async ({ api }) => {
    expect((await api.get(`${base}/children`)).status()).toBe(404);
    expect((await api.put(`/Marti/api/missions/guid/${childGuid}/parent/guid/${guid}`)).status()).toBe(200);
    expect((await body<{ name: string }[]>(await api.get(`${base}/children`))).map(c => c.name)).toEqual([childName]);
    expect((await api.delete(`/Marti/api/missions/guid/${childGuid}/parent`)).status()).toBe(200);
    expect((await api.get(`${base}/children`)).status()).toBe(404);
  });

  test('DELETE both missions', async ({ api }) => {
    for (const mission of [childName, name]) {
      expect((await api.delete(`/Marti/api/missions/${mission}`, { creatorUid, deepDelete: true })).status(), mission).toBe(200);
    }
    expect((await api.get(base)).status()).toBe(410);
  });
});
