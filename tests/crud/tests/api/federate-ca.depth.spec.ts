/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { selfSignedCa } from '../../src/pki.js';
import { uniqueId } from '../../src/unique.js';

const body = async <T>(response: { json(): Promise<unknown> }): Promise<T> =>
  ((await response.json()) as { data: T }).data;

interface CaSummary {
  subjectDN: string;
  fingerPrint: string;
  allowTokenAuth: boolean;
  tokenAuthDuration: number;
}

/**
 * A federate certificate authority from upload to removal, with its token
 * setting changed in between.
 */
test.describe.serial('Federate certificate authority journey @api @crud @federation', () => {
  const cn = uniqueId('e2e-fedca');
  let fingerprint = '';

  const mine = async (api: ApiClient) =>
    (await body<CaSummary[]>(await api.get('/Marti/api/federatecertificates'))).find(c => c.subjectDN.includes(`CN=${cn}`));

  test.afterAll(async () => {
    if (fingerprint) {
      const client = await ApiClient.createAuthenticated();
      await client.delete(`/Marti/api/federatecertificates/${fingerprint}`).catch(() => {});
      await client.dispose();
    }
  });

  test('UPLOAD a certificate authority', async ({ api }) => {
    const res = await api.postMultipart('/Marti/api/federatecertificates', {
      file: { name: 'ca.pem', mimeType: 'application/x-pem-file', buffer: selfSignedCa(`/O=e2e/CN=${cn}`) },
    });
    expect(res.status(), await res.text()).toBe(200);
  });

  test('LIST shows it with token authentication off', async ({ api }) => {
    const ca = await mine(api);
    expect(ca, cn).toBeTruthy();
    expect(ca!.fingerPrint).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    expect(ca!.allowTokenAuth).toBe(false);
    fingerprint = ca!.fingerPrint;
  });

  test('UPDATE turns token authentication on for it', async ({ api }) => {
    const res = await api.post('/Marti/api/federatecatokenauth', {
      fingerPrint: fingerprint,
      allowTokenAuth: true,
      tokenAuthDuration: 3_600_000,
    });
    expect(res.status(), await res.text()).toBe(200);
    const ca = await mine(api);
    expect(ca!.allowTokenAuth).toBe(true);
    expect(ca!.tokenAuthDuration).toBe(3_600_000);
  });

  test('a request that names no fingerprint is 500', async ({ api }) => {
    expect((await api.post('/Marti/api/federatecatokenauth', { allowTokenAuth: true })).status()).toBe(500);
  });

  test('DELETE removes it', async ({ api }) => {
    expect((await api.delete(`/Marti/api/federatecertificates/${fingerprint}`)).status()).toBe(200);
    expect(await mine(api)).toBeUndefined();
  });
});

/**
 * A federate exists only once a peer has connected, and no API creates one.
 * These calls show what the per-federate routes answer for an id the server
 * has never seen: each accepts the request and stores nothing.
 */
test.describe('Per-federate routes for a federate that never connected @api @federation', () => {
  const id = uniqueId('e2e-nofed');

  test('writing details echoes them and creates no federate', async ({ api }) => {
    const res = await api.put('/Marti/api/federatedetails', { id, name: id, shareAlerts: true, archive: false, notes: 'e2e' });
    expect(res.status()).toBe(200);
    expect((await body<{ id: string }>(res)).id).toBe(id);
    const read = await api.get(`/Marti/api/federatedetails/${id}`);
    expect(read.status()).toBe(200);
    expect((await read.json()) as object).not.toHaveProperty('data');
    const all = await body<{ id: string }[]>(await api.get('/Marti/api/federates'));
    expect(all.map(f => f.id)).not.toContain(id);
  });

  test('group, mapping, contact and hop-limit reads are empty', async ({ api }) => {
    expect(await body(await api.get(`/Marti/api/federategroups/${id}`))).toEqual([]);
    expect(await body(await api.get(`/Marti/api/federategroupsmap/${id}`))).toEqual({});
    expect(await body(await api.get(`/Marti/api/federatecontacts/${id}`))).toEqual([]);
    expect(await body(await api.get(`/Marti/api/federateremotegroups/${id}`))).toEqual([]);
    expect(await body(await api.get(`/Marti/api/federate-outbound-groups-hop-limit/${id}`))).toEqual([]);
  });

  test('group mapping and hop-limit writes are accepted and leave nothing behind', async ({ api }) => {
    expect((await api.post(`/Marti/api/federategroupsmap/${id}`, undefined, { remoteGroup: 'e2e-r', localGroup: 'e2e-l' })).status()).toBe(200);
    expect(await body(await api.get(`/Marti/api/federategroupsmap/${id}`))).toEqual({});
    expect((await api.delete(`/Marti/api/federategroupsmap/${id}`, { remoteGroup: 'e2e-r', localGroup: 'e2e-l' })).status()).toBe(200);
    expect((await api.delete(`/Marti/api/federategroups/${id}`, { group: 'e2e-g', direction: 'INBOUND' })).status()).toBe(200);

    // The hop limit is read as a string; a number is a 500.
    expect((await api.post(`/Marti/api/federate-outbound-groups-hop-limit/${id}`, { groupName: 'e2e-g', hopLimit: 2 })).status()).toBe(500);
    expect((await api.post(`/Marti/api/federate-outbound-groups-hop-limit/${id}`, { groupName: 'e2e-g', hopLimit: '2' })).status()).toBe(200);
    expect(await body(await api.get(`/Marti/api/federate-outbound-groups-hop-limit/${id}`))).toEqual([]);
  });
});
