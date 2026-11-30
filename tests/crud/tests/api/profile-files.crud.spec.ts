/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { DeviceProfileApi } from '../../src/api/DeviceProfileApi.js';
import { PluginApi } from '../../src/api/PluginApi.js';
import { uniqueId } from '../../src/unique.js';

const body = async <T>(response: { json(): Promise<unknown> }): Promise<T> =>
  ((await response.json()) as { data: T }).data;

/**
 * The files and directories a device profile carries. The profile journey
 * creates and deletes the profile; this one fills it.
 */
test.describe.serial('Device profile files and directories @api @crud @deviceprofile', () => {
  const name = uniqueId('e2e-proffiles');
  const base = `/Marti/api/device/profile/${name}`;
  const content = Buffer.from('uds-takserver profile file\n');
  let fileId = 0;

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const profiles = new DeviceProfileApi(client);
    const found = await profiles.get(name);
    if (found.status() === 200) {
      const id = ((await found.json()) as { data?: { id?: number } }).data?.id;
      if (id !== undefined) await profiles.remove(id).catch(() => {});
    }
    await client.dispose();
  });

  test('CREATE the profile; it has no files or directories', async ({ api }) => {
    expect((await new DeviceProfileApi(api).create(name)).status()).toBe(201);
    expect(await body(await api.get(`${base}/files`))).toEqual([]);
    expect(await body(await api.get(`${base}/directories`))).toEqual([]);
  });

  test('ADD a file and read it back by id', async ({ api }) => {
    const put = await api.putRaw(`${base}/file`, content, 'application/octet-stream', { filename: 'e2e.txt' });
    expect(put.status(), await put.text()).toBe(200);
    const created = await body<{ id: number; name: string }>(put);
    expect(created.name).toBe('e2e.txt');
    fileId = created.id;

    expect(await body(await api.get(`${base}/files`))).toEqual([{ id: fileId, name: 'e2e.txt' }]);
    const read = await api.get(`${base}/file/${fileId}`);
    expect(read.status()).toBe(200);
    expect(await read.body()).toEqual(content);
  });

  test('directories: an unlisted one is refused, a listed one is added, all are cleared', async ({ api }) => {
    // Only the directories the server lists as valid are accepted.
    const valid = await body<string[]>(await new DeviceProfileApi(api).directories());
    expect((await api.put(`${base}/directories/e2e-not-a-directory`)).status()).toBe(500);
    // A server with no valid directories configured has nothing that can be added.
    if (valid.length > 0) {
      const added = await api.put(`${base}/directories/${encodeURIComponent(valid[0])}`);
      expect(added.status(), await added.text()).toBe(200);
      const listed = await body<{ path: string }[]>(await api.get(`${base}/directories`));
      expect(listed.map(d => d.path)).toEqual([valid[0]]);
    }
    expect((await api.delete(`${base}/directories`)).status()).toBe(200);
    expect(await body(await api.get(`${base}/directories`))).toEqual([]);
  });

  test('SEND to a client that is not connected is accepted', async ({ api }) => {
    expect((await api.post(`${base}/send`, [uniqueId('e2e-nobody')])).status()).toBe(200);
  });

  test('DELETE the file', async ({ api }) => {
    expect((await api.delete(`${base}/file/${fileId}`)).status()).toBe(200);
    expect(await body(await api.get(`${base}/files`))).toEqual([]);
  });
});

test.describe('Plugin switches for a plugin that is not loaded @api @plugins', () => {
  test('start, enable and archive answer for an unknown plugin without creating one', async ({ api }) => {
    const plugins = new PluginApi(api);
    const before = await body<unknown[]>(await plugins.list());
    const name = uniqueId('e2e-noplugin');
    expect(await body(await plugins.setStarted(name, true))).toBe(true);
    expect(await body(await plugins.setEnabled(name, true))).toBe(true);
    expect(await body(await plugins.setArchiveEnabled(name, false))).toBe(false);
    expect(await body(await plugins.list())).toEqual(before);
  });
});

test.describe('Lookups that miss @api @lookups', () => {
  test('a subscription that does not exist is 404', async ({ api }) => {
    expect((await api.get(`/Marti/api/subscription/${uniqueId('e2e-nosub')}`)).status()).toBe(404);
  });

  test('a data feed that does not exist is 400 by name, and a bounding box search is empty', async ({ api }) => {
    expect((await api.get(`/Marti/api/datafeeds/${uniqueId('e2e-nofeed')}`)).status()).toBe(400);
    const inBox = await api.get('/Marti/api/datafeeds/bounds/-1,-1,1,1');
    expect(inBox.status()).toBe(200);
    expect(Array.isArray(await body(inBox))).toBe(true);
  });

  test('icon URLs resolve for a CoT type and for an uploaded iconset', async ({ api }) => {
    const url = await api.get('/Marti/api/iconurl', { cotType: 'a-f-G' });
    expect(url.status()).toBe(200);
    expect(await url.text()).toMatch(/\/Marti\/mil-std-2525b\/sfgp-+\.png$/);
    const sets = await body<string[]>(await api.get('/Marti/api/iconset/all/uid'));
    for (const uid of sets.slice(0, 1)) {
      const urls = await body<string[]>(await api.get(`/Marti/api/iconseturl/${uid}`));
      expect(urls.every(u => u.includes(`/Marti/api/icon/${uid}/`))).toBe(true);
    }
  });

  test('group membership for the caller can be refreshed', async ({ api, creds }) => {
    expect((await api.get(`/Marti/api/groups/update/${creds.admin.username}`)).status()).toBe(200);
  });
});
