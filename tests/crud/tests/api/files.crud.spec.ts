/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { uniqueId } from '../../src/unique.js';

/**
 * A file's life in the enterprise sync store: upload, read back by hash, edit
 * its metadata through both metadata APIs, find it in the listings, delete it.
 *
 * The upload itself is the /Marti/sync/upload servlet, which the OpenAPI
 * document does not list; everything after it is a published operation.
 */
interface Resource {
  name: string;
  hash: string;
  keywords: string[];
  size: number;
  tool?: string;
  submitter?: string;
}

test.describe.serial('Enterprise sync file CRUD journey @api @crud @files', () => {
  const name = `${uniqueId('e2e-file')}.txt`;
  const content = Buffer.from(`uds-takserver api suite ${name}\n`);
  let hash = '';

  const find = async (api: ApiClient): Promise<Resource[]> => {
    const res = await api.get('/Marti/api/sync/search', { name });
    expect(res.status()).toBe(200);
    return ((await res.json()) as { data: Resource[] }).data;
  };

  test.afterAll(async () => {
    if (!hash) return;
    const client = await ApiClient.createAuthenticated();
    await client.delete(`/Marti/api/files/${hash}`).catch(() => {});
    await client.dispose();
  });

  test('CREATE uploads the file and returns its hash', async ({ api }) => {
    const res = await api.postRaw('/Marti/sync/upload', content, 'text/plain', { name, creatorUid: 'e2e' });
    expect(res.status(), await res.text()).toBe(200);
    const body = (await res.json()) as { Hash: string; Name: string };
    expect(body.Name).toBe(name);
    expect(body.Hash).toMatch(/^[0-9a-f]{64}$/);
    hash = body.Hash;
  });

  test('READ by hash returns the same bytes', async ({ api }) => {
    const res = await api.get(`/Marti/api/files/${hash}`);
    expect(res.status()).toBe(200);
    expect(await res.body()).toEqual(content);
  });

  test('HEAD by hash answers 200 without a body', async ({ api }) => {
    const res = await api.head(`/Marti/api/files/${hash}`);
    expect(res.status()).toBe(200);
    expect((await res.body()).length).toBe(0);
  });

  test('SEARCH finds the file with its size and no keywords', async ({ api }) => {
    const found = await find(api);
    expect(found.map(f => f.hash)).toEqual([hash]);
    expect(found[0].size).toBe(content.length);
    expect(found[0].keywords).toEqual([]);
  });

  test('LIST and COUNT of file metadata include it', async ({ api }) => {
    const list = await api.get('/Marti/api/files/metadata', { name, limit: 10, page: 0 });
    expect(list.status()).toBe(200);
    const rows = ((await list.json()) as { data: { Hash: string; Name: string }[] }).data;
    expect(rows.map(r => r.Hash)).toContain(hash);
    const count = await api.get('/Marti/api/files/metadata/count');
    expect(((await count.json()) as { data: number }).data).toBeGreaterThan(0);
  });

  test('UPDATE keywords through the sync metadata API', async ({ api }) => {
    const res = await api.put(`/Marti/api/sync/metadata/${hash}/keywords`, ['e2e-one', 'e2e-two']);
    expect(res.status(), await res.text()).toBe(200);
    expect((await find(api))[0].keywords.sort()).toEqual(['e2e-one', 'e2e-two']);
  });

  test('UPDATE keywords through the file manager API replaces them', async ({ api }) => {
    const res = await api.put(`/Marti/api/files/${hash}/metadata`, undefined, { keywords: 'e2e-three' });
    expect(res.status()).toBe(200);
    expect((await find(api))[0].keywords).toEqual(['e2e-three']);
  });

  test('UPDATE one metadata field and the expiration', async ({ api }) => {
    const tool = await api.putText(`/Marti/api/sync/metadata/${hash}/tool`, 'public');
    expect(tool.status(), await tool.text()).toBe(200);
    const expiration = await api.put(`/Marti/api/sync/metadata/${hash}/expiration`, undefined, { expiration: 4102444800 });
    expect(expiration.status()).toBe(200);
    const res = await api.get(`/Marti/api/resources/${hash}`);
    expect(res.status()).toBe(200);
    const [resource] = ((await res.json()) as { data: Resource[] }).data;
    expect(resource.tool).toBe('public');
  });

  test('DELETE removes the file', async ({ api }) => {
    expect((await api.delete(`/Marti/api/files/${hash}`)).status()).toBe(200);
  });

  test('READ after delete is 400 and SEARCH no longer finds it', async ({ api }) => {
    expect((await api.get(`/Marti/api/files/${hash}`)).status()).toBe(400);
    expect(await find(api)).toEqual([]);
  });
});
