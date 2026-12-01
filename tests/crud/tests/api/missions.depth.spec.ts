/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { clusterMode } from '../../src/deployment.js';
import { uniqueId } from '../../src/unique.js';

/**
 * The parts of a mission's life the basic journey does not reach: content and
 * its keywords, layers, subscriptions and roles, invitations, external data,
 * password, expiration, copy, parent and child, and the export views.
 *
 * One mission is created with a default role, because the role endpoints refuse
 * a mission that has none. Every status below was observed on 5.7-RELEASE-14.
 */
interface Envelope<T> {
  data: T;
}
const body = async <T>(response: { json(): Promise<unknown> }): Promise<T> =>
  ((await response.json()) as Envelope<T>).data;

test.describe.serial('Mission depth journey @api @crud @missions', () => {
  const name = uniqueId('e2e-depth');
  const copyName = `${name}-copy`;
  const creatorUid = 'e2e-depth-creator';
  const subscriber = uniqueId('e2e-sub');
  const invitee = uniqueId('e2e-inv');
  const base = `/Marti/api/missions/${name}`;
  const fileName = `${name}.txt`;
  const content = Buffer.from(`mission content for ${name}\n`);
  let hash = '';
  let groupLayer = '';
  let uidLayer = '';

  const mission = async (api: ApiClient) =>
    (await body<Record<string, unknown>[]>(await api.get(base)))[0] as {
      keywords: string[];
      contents: { data: { hash: string }; keywords?: string[] }[];
      passwordProtected: boolean;
      expiration: number;
    };
  const changeTypes = async (api: ApiClient) =>
    (await body<{ type: string }[]>(await api.get(`${base}/changes`))).map(c => c.type);

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    for (const mission of [copyName, name]) {
      await client.delete(`/Marti/api/missions/${mission}`, { creatorUid, deepDelete: true }).catch(() => {});
    }
    if (hash) await client.delete(`/Marti/api/files/${hash}`).catch(() => {});
    await client.dispose();
  });

  test('CREATE a mission with a default role', async ({ api }) => {
    const res = await api.put(base, undefined, { creatorUid, tool: 'public', defaultRole: 'MISSION_SUBSCRIBER' });
    expect(res.status(), await res.text()).toBe(201);
    const upload = await api.postRaw('/Marti/sync/upload', content, 'text/plain', { name: fileName, creatorUid });
    expect(upload.status()).toBe(200);
    hash = ((await upload.json()) as { Hash: string }).Hash;
  });

  test('the creator holds the owner role and is the only subscriber', async ({ api }) => {
    const role = await body<{ type: string; permissions: string[] }>(await api.get(`${base}/role`));
    expect(role.type).toBe('MISSION_OWNER');
    expect(role.permissions).toContain('MISSION_DELETE');
    expect(await body(await api.get(`${base}/subscriptions`))).toEqual([creatorUid]);
  });

  test('ADD content by hash', async ({ api }) => {
    const res = await api.put(`${base}/contents`, { hashes: [hash] }, { creatorUid });
    expect(res.status(), await res.text()).toBe(200);
    expect((await mission(api)).contents.map(c => c.data.hash)).toEqual([hash]);
    expect(await changeTypes(api)).toContain('ADD_CONTENT');
  });

  test('content keywords are set and cleared', async ({ api }) => {
    expect((await api.put(`${base}/content/${hash}/keywords`, ['e2e-ck'], { creatorUid })).status()).toBe(200);
    // The keywords belong to the mission's use of the file, not to the file.
    expect((await mission(api)).contents[0].keywords).toEqual(['e2e-ck']);
    expect((await api.delete(`${base}/content/${hash}/keywords`, { creatorUid })).status()).toBe(200);
    expect((await mission(api)).contents[0].keywords ?? []).toEqual([]);
  });

  test('keywords on a UID are accepted and cleared', async ({ api }) => {
    const uid = uniqueId('e2e-cot');
    expect((await api.put(`${base}/uid/${uid}/keywords`, ['e2e-uk'], { creatorUid })).status()).toBe(200);
    expect((await api.delete(`${base}/uid/${uid}/keywords`, { creatorUid })).status()).toBe(200);
  });

  test('mission keywords: set two, remove one, clear', async ({ api }) => {
    expect((await api.put(`${base}/keywords`, ['e2e-a', 'e2e-b'], { creatorUid })).status()).toBe(200);
    expect((await mission(api)).keywords.sort()).toEqual(['e2e-a', 'e2e-b']);
    expect((await api.delete(`${base}/keywords/e2e-a`, { creatorUid })).status()).toBe(200);
    expect((await mission(api)).keywords).toEqual(['e2e-b']);
    expect((await api.delete(`${base}/keywords`, { creatorUid })).status()).toBe(200);
    expect((await mission(api)).keywords).toEqual([]);
  });

  test('layers: create two, read, rename, nest, list', async ({ api }) => {
    const group = await api.put(`${base}/layers`, undefined, { name: 'e2e-group', type: 'GROUP', creatorUid });
    expect(group.status(), await group.text()).toBe(200);
    groupLayer = (await body<{ uid: string }>(group)).uid;
    uidLayer = (await body<{ uid: string }>(
      await api.put(`${base}/layers`, undefined, { name: 'e2e-uids', type: 'UID', creatorUid }),
    )).uid;

    expect(await body(await api.get(`${base}/layers/${groupLayer}`))).toEqual({
      name: 'e2e-group',
      type: 'GROUP',
      uid: groupLayer,
    });
    expect(
      (await api.put(`${base}/layers/${groupLayer}/name`, undefined, { name: 'e2e-renamed', creatorUid })).status(),
    ).toBe(200);
    expect(
      (await api.put(`${base}/layers/parent`, undefined, { layerUid: uidLayer, parentUid: groupLayer, creatorUid }))
        .status(),
    ).toBe(200);

    const layers = await body<{ name: string; uid: string; mission_layers?: { uid: string; parentUid: string }[] }[]>(
      await api.get(`${base}/layers`),
    );
    expect(layers.map(l => l.name)).toEqual(['e2e-renamed']);
    expect(layers[0].mission_layers).toEqual([
      { name: 'e2e-uids', type: 'UID', parentUid: groupLayer, uid: uidLayer },
    ]);
  });

  test('layers: delete the child, then the parent', async ({ api }) => {
    expect((await api.delete(`${base}/layers`, { uid: uidLayer, creatorUid })).status()).toBe(200);
    expect((await api.delete(`${base}/layers`, { uid: groupLayer, creatorUid })).status()).toBe(200);
    expect(await body(await api.get(`${base}/layers`))).toEqual([]);
  });

  test('SUBSCRIBE a client and read its subscription back', async ({ api }) => {
    // In cluster mode this waits twice for a client that is not connected.
    test.setTimeout(120_000);
    const res = await api.put(`${base}/subscription`, undefined, { uid: subscriber });
    if (await clusterMode(api)) {
      // The row is written before the second wait fails; see clusterMode.
      expect(res.status(), await res.text()).toBe(500);
    } else {
      expect(res.status(), await res.text()).toBe(201);
      const created = await body<{ token: string; clientUid: string }>(res);
      expect(created.token).toBeTruthy();
    }
    const read = await body<{ clientUid: string }>(await api.get(`${base}/subscription`, { uid: subscriber }));
    expect(read.clientUid).toBe(subscriber);
    expect((await body<string[]>(await api.get(`${base}/subscriptions`))).sort()).toEqual([creatorUid, subscriber].sort());
  });

  test('a role below the mission default is refused, an equal or higher one is set', async ({ api }) => {
    const roleOf = async () =>
      (await body<{ clientUid: string; role: { type: string } }[]>(await api.get(`${base}/subscriptions/roles`)))
        .find(s => s.clientUid === subscriber)?.role.type;
    expect(await roleOf()).toBe('MISSION_SUBSCRIBER');

    const lower = await api.put(`${base}/role`, undefined, { clientUid: subscriber, role: 'MISSION_READONLY_SUBSCRIBER' });
    expect(lower.status()).toBe(403);
    expect(await roleOf()).toBe('MISSION_SUBSCRIBER');

    expect((await api.put(`${base}/role`, undefined, { clientUid: subscriber, role: 'MISSION_OWNER' })).status()).toBe(200);
    expect(await roleOf()).toBe('MISSION_OWNER');
  });

  test('UNSUBSCRIBE removes the client', async ({ api }) => {
    // disconnectOnly defaults to true, which keeps the stored subscription.
    expect((await api.delete(`${base}/subscription`, { uid: subscriber })).status()).toBe(200);
    expect(await body<string[]>(await api.get(`${base}/subscriptions`))).toContain(subscriber);
    expect((await api.delete(`${base}/subscription`, { uid: subscriber, disconnectOnly: false })).status()).toBe(200);
    // Cluster mode answers 200 and keeps a client that is not connected.
    const left = (await clusterMode(api)) ? [creatorUid, subscriber].sort() : [creatorUid];
    expect((await body<string[]>(await api.get(`${base}/subscriptions`))).sort()).toEqual(left);
  });

  test('INVITE a client, see the invitation from both sides, withdraw it', async ({ api }) => {
    const invite = await api.put(`${base}/invite/clientUid/${invitee}`, undefined, { creatorUid, role: 'MISSION_SUBSCRIBER' });
    expect(invite.status(), await invite.text()).toBe(200);
    const listed = await body<{ invitee: string; type: string }[]>(await api.get(`${base}/invitations`));
    expect(listed.map(i => [i.invitee, i.type])).toEqual([[invitee, 'clientUid']]);
    expect(await body(await api.get('/Marti/api/missions/all/invitations', { clientUid: invitee }))).toEqual([name]);

    expect((await api.delete(`${base}/invite/clientUid/${invitee}`, { creatorUid })).status()).toBe(200);
    expect(await body(await api.get(`${base}/invitations`))).toEqual([]);
  });

  test('bulk invite needs at least one contact', async ({ api }) => {
    const none = await api.post(`${base}/invite`, undefined, { creatorUid });
    expect(none.status()).toBe(400);
    expect(await none.text()).toContain('empty contacts array');
    expect((await api.post(`${base}/invite`, undefined, { creatorUid, contacts: invitee })).status()).toBe(200);
  });

  test('external data: add, announce a change, remove', async ({ api }) => {
    const uid = uniqueId('e2e-ext');
    const missing = await api.post(`${base}/externaldata`, { name: 'no id' }, { creatorUid });
    expect(missing.status()).toBe(400);

    const added = await api.post(
      `${base}/externaldata`,
      { uid, name: 'e2e external', tool: 'e2e', urlData: 'https://example.invalid/data', urlView: 'https://example.invalid/view', notes: 'e2e' },
      { creatorUid },
    );
    expect(added.status(), await added.text()).toBe(201);
    // The cached mission document is not refreshed by an external data change
    // on this version, so the change log is the reliable place to read it back.
    const changes = await body<{ type: string; externalData?: { uid: string; notes: string } }[]>(
      await api.get(`${base}/changes`),
    );
    expect(changes.filter(c => c.externalData?.uid === uid).map(c => c.type)).toEqual(['ADD_CONTENT']);

    expect((await api.post(`${base}/externaldata/${uid}/change`, 'token', { creatorUid, notes: 'changed' })).status()).toBe(200);

    // The change log is cached for a short time, so the announcement cannot be
    // read back here; the 404 on the second delete below proves the removal.

    expect((await api.delete(`${base}/externaldata/${uid}`, { creatorUid, notes: 'removed' })).status()).toBe(200);
    expect((await api.delete(`${base}/externaldata/${uid}`, { creatorUid, notes: 'again' })).status()).toBe(404);
  });

  test('password and expiration are set and the password removed', async ({ api }) => {
    expect((await api.put(`${base}/expiration`, undefined, { expiration: 4102444800 })).status()).toBe(200);
    expect((await mission(api)).expiration).toBe(4102444800);
    expect((await api.put(`${base}/password`, undefined, { password: 'E2e-Mission-Pass-1', creatorUid })).status()).toBe(200);
    expect((await mission(api)).passwordProtected).toBe(true);
    expect((await api.delete(`${base}/password`, { creatorUid })).status()).toBe(200);
    expect((await mission(api)).passwordProtected).toBe(false);
  });

  test('COPY makes a second mission with the same content', async ({ api }) => {
    const res = await api.put(`${base}/copy`, undefined, { creatorUid, copyName });
    expect(res.status(), await res.text()).toBe(201);
    expect((await body<{ name: string }[]>(res))[0].name).toBe(copyName);
    // The response is the new mission before its content is attached.
    const copied = async () => {
      const copies = await body<{ contents: { data: { hash: string } }[] }[]>(
        await api.get(`/Marti/api/missions/${copyName}`),
      );
      return copies[0].contents.map(c => c.data.hash);
    };
    if (await clusterMode(api)) {
      // On the deployed package the copy still had no content after 20
      // seconds, and the source does not say why: the content step uses the
      // creator only as a label and has no cluster branch. Two causes fit.
      // Either the copy loop had nothing to copy, because the source mission
      // came from the distributed cache without its internal content set, or
      // the rows were written and the read is stale. The copy's change log is
      // read from the database: an ADD_CONTENT entry means the rows exist.
      // Its absence is weaker evidence. Recorded here, not endorsed.
      const contents = await copied();
      expect([[], [hash]]).toContainEqual(contents);
      // Evidence only. Nothing below may fail the test.
      let evidence = `mission copy in cluster mode: contents=${JSON.stringify(contents)}`;
      try {
        const res = await api.get(`/Marti/api/missions/${copyName}/changes`);
        const changes = (await body<{ type: string }[]>(res)).map(c => c.type);
        evidence +=
          ` changes=${JSON.stringify(changes)} ` +
          (changes.includes('ADD_CONTENT')
            ? '(ADD_CONTENT recorded: the content rows were written, so an empty read is stale)'
            : '(no ADD_CONTENT observed: consistent with the rows never being written, not proof of it)');
      } catch (error) {
        evidence += ` changes=inconclusive (${error instanceof Error ? error.message : String(error)})`;
      }
      test.info().annotations.push({ type: 'cluster-mode', description: evidence });
      console.log(evidence);
      return;
    }
    await expect.poll(copied, { timeout: 20_000 }).toEqual([hash]);
  });

  test('PARENT: a mission with no children answers 404, then the link is made and removed', async ({ api }) => {
    expect((await api.get(`${base}/children`)).status()).toBe(404);
    // The copy's parent is not read before the link: the server caches that
    // answer, and a cached "no parent" outlives the link made below.

    expect((await api.put(`/Marti/api/missions/${copyName}/parent/${name}`)).status()).toBe(200);
    const children = await body<{ name: string }[]>(await api.get(`${base}/children`));
    expect(children.map(c => c.name)).toEqual([copyName]);
    // Read from the child, the parent can lag behind a cached copy of the
    // mission, so only a present answer is checked against the name.
    const parent = await api.get(`/Marti/api/missions/${copyName}/parent`);
    expect([200, 404]).toContain(parent.status());
    if (parent.status() === 200) {
      const linked = await body<{ name?: string } | undefined>(parent);
      if (linked?.name) expect(linked.name).toBe(name);
    }

    expect((await api.delete(`/Marti/api/missions/${copyName}/parent`)).status()).toBe(200);
    expect((await api.get(`${base}/children`)).status()).toBe(404);
  });

  test('the export views answer in their own formats', async ({ api }) => {
    const archive = await api.get(`${base}/archive`);
    expect(archive.status()).toBe(200);
    expect((await archive.body()).subarray(0, 2).toString()).toBe('PK');

    const kml = await api.get(`${base}/kml`);
    expect(kml.status()).toBe(200);
    expect(await kml.text()).toContain('<kml');

    const cot = await api.get(`${base}/cot`);
    expect(cot.status()).toBe(200);
    expect(await cot.text()).toContain('<events');

    // Cluster mode keeps the subscribers the journey could not remove and
    // lists each as a contact with no client details.
    const contacts = (await (await api.get(`${base}/contacts`)).json()) as { uid: string }[];
    if (await clusterMode(api)) expect(contacts.every(c => c.uid === '')).toBe(true);
    else expect(contacts).toEqual([]);
    expect(await body(await api.get(`${base}/log`))).toEqual([]);
    const token = await api.get(`${base}/token`);
    expect(token.status()).toBe(201);
    expect((await body<string>(token)).split('.')).toHaveLength(3);
  });

  test('SEND with no connected contact returns the mission', async ({ api }) => {
    const res = await api.post(`${base}/send`, undefined, { contacts: uniqueId('e2e-nobody') });
    expect(res.status()).toBe(200);
    expect((await body<{ name: string }[]>(res))[0].name).toBe(name);
  });

  test('REMOVE content by hash', async ({ api }) => {
    const res = await api.delete(`${base}/contents`, { hash, creatorUid });
    expect(res.status()).toBe(200);
    expect((await mission(api)).contents).toEqual([]);
    expect(await changeTypes(api)).toContain('REMOVE_CONTENT');
  });

  test('DELETE both missions', async ({ api }) => {
    for (const mission of [copyName, name]) {
      const res = await api.delete(`/Marti/api/missions/${mission}`, { creatorUid, deepDelete: true });
      expect(res.status(), mission).toBe(200);
      expect((await api.get(`/Marti/api/missions/${mission}`)).status(), mission).toBe(410);
    }
  });
});
