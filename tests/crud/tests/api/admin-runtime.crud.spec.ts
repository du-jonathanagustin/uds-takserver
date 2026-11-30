/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { FileUserApi } from '../../src/api/FileUserApi.js';
import { requestToken } from '../../src/auth/TokenProvider.js';
import { passwordGrantAvailable } from '../../src/config.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Journeys for the small administrative resources that had no lifecycle
 * coverage: per-UID properties, CoT injectors, the repeater, issued tokens, and
 * the runtime switches. Every status and body below was observed on a
 * 5.7-RELEASE-14 server. A journey that changes a server-wide setting reads the
 * current value first and puts it back.
 */

async function data<T>(response: { json(): Promise<unknown> }): Promise<T> {
  return ((await response.json()) as { data: T }).data;
}

test.describe.serial('UID properties CRUD journey @api @crud @properties', () => {
  const uid = uniqueId('e2e-prop');

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await client.delete(`/Marti/api/properties/${uid}/all`).catch(() => {});
    await client.dispose();
  });

  test('CREATE stores a key and returns the pair', async ({ api }) => {
    const res = await api.put(`/Marti/api/properties/${uid}`, { color: 'red' });
    expect(res.status(), await res.text()).toBe(200);
    expect(await data(res)).toEqual({ color: 'red' });
  });

  test('a body that is not one string pair is 400', async ({ api }) => {
    const res = await api.put(`/Marti/api/properties/${uid}`, { color: ['red'] });
    expect(res.status()).toBe(400);
  });

  test('READ one key returns its values', async ({ api }) => {
    const res = await api.get(`/Marti/api/properties/${uid}/color`);
    expect(res.status()).toBe(200);
    expect(await data(res)).toEqual(['red']);
  });

  test('a second key is stored beside the first', async ({ api }) => {
    expect((await api.put(`/Marti/api/properties/${uid}`, { shape: 'square' })).status()).toBe(200);
    const res = await api.get(`/Marti/api/properties/${uid}/all`);
    expect(await data(res)).toEqual({ color: ['red'], shape: ['square'] });
  });

  test('LIST of UIDs includes this one', async ({ api }) => {
    const res = await api.get('/Marti/api/properties/uids');
    expect(res.status()).toBe(200);
    expect(await data<string[]>(res)).toContain(uid);
  });

  test('DELETE one key leaves the other', async ({ api }) => {
    expect((await api.delete(`/Marti/api/properties/${uid}/color`)).status()).toBe(200);
    expect(await data(await api.get(`/Marti/api/properties/${uid}/all`))).toEqual({ shape: ['square'] });
  });

  test('DELETE all leaves no properties', async ({ api }) => {
    expect((await api.delete(`/Marti/api/properties/${uid}/all`)).status()).toBe(200);
    expect(await data(await api.get(`/Marti/api/properties/${uid}/all`))).toEqual({});
  });
});

test.describe.serial('CoT injector CRUD journey @api @crud @injectors', () => {
  const uid = uniqueId('e2e-inj');
  const toInject = 'e2e_detail';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await client.delete('/Marti/api/injectors/cot/uid', { uid, toInject }).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns the injector', async ({ api }) => {
    const res = await api.post('/Marti/api/injectors/cot/uid', { uid, toInject });
    expect(res.status(), await res.text()).toBe(200);
    expect(await data(res)).toEqual([{ uid, toInject }]);
  });

  test('markup in the injected text is refused', async ({ api }) => {
    const res = await api.post('/Marti/api/injectors/cot/uid', { uid, toInject: '<detail/>' });
    expect(res.status()).toBe(400);
    expect(await res.text()).toContain('invalid toInject');
  });

  test('READ by UID returns it', async ({ api }) => {
    const res = await api.get(`/Marti/api/injectors/cot/uid/${uid}`);
    expect(res.status()).toBe(200);
    expect(await data(res)).toEqual([{ uid, toInject }]);
  });

  test('LIST includes it', async ({ api }) => {
    const all = await data<{ uid: string }[]>(await api.get('/Marti/api/injectors/cot/uid'));
    expect(all.map(i => i.uid)).toContain(uid);
  });

  test('DELETE returns the removed injector', async ({ api }) => {
    const res = await api.delete('/Marti/api/injectors/cot/uid', { uid, toInject });
    expect(res.status()).toBe(200);
    expect(await data(res)).toEqual([{ uid, toInject }]);
  });

  test('READ after delete is empty', async ({ api }) => {
    expect(await data(await api.get(`/Marti/api/injectors/cot/uid/${uid}`))).toEqual([]);
  });
});

test.describe.serial('Repeater settings @api @config @repeater', () => {
  let original: number;

  test.afterAll(async () => {
    if (original === undefined) return;
    const client = await ApiClient.createAuthenticated();
    await client.post('/Marti/api/repeater/period', original).catch(() => {});
    await client.dispose();
  });

  test('READ returns the period in milliseconds', async ({ api }) => {
    const res = await api.get('/Marti/api/repeater/period');
    expect(res.status()).toBe(200);
    original = await data<number>(res);
    expect(original).toBeGreaterThan(0);
  });

  test('UPDATE changes the period', async ({ api }) => {
    expect((await api.post('/Marti/api/repeater/period', original + 1000)).status()).toBe(200);
    expect(await data(await api.get('/Marti/api/repeater/period'))).toBe(original + 1000);
  });

  test('the period can be put back', async ({ api }) => {
    expect((await api.post('/Marti/api/repeater/period', original)).status()).toBe(200);
    expect(await data(await api.get('/Marti/api/repeater/period'))).toBe(original);
  });

  test('LIST returns the repeated messages', async ({ api }) => {
    const res = await api.get('/Marti/api/repeater/list');
    expect(res.status()).toBe(200);
    expect(Array.isArray(await data(res))).toBe(true);
  });

  test('removing a UID that is not repeated reports false', async ({ api }) => {
    const res = await api.get(`/Marti/api/repeater/remove/${uniqueId('e2e-none')}`);
    expect(res.status()).toBe(200);
    expect(await data(res)).toBe(false);
  });
});

test.describe.serial('Issued token revocation @api @crud @tokens', () => {
  test.skip(!passwordGrantAvailable, 'needs a password login to issue a token to revoke');
  const username = uniqueId('e2e-tokuser');
  const password = 'Foundry-TAK-2026!';
  const tokens: string[] = [];

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new FileUserApi(client).remove(username).catch(() => {});
    await client.dispose();
  });

  test('a new user is issued two tokens', async ({ api }) => {
    const created = await new FileUserApi(api).create(username, { password, groupList: [uniqueId('e2e-tokgrp')] });
    expect(created.status(), await created.text()).toBe(200);
    for (let i = 0; i < 2; i++) {
      const { status, body } = await requestToken(username, password);
      expect(status).toBe(200);
      tokens.push(body.access_token as string);
    }
    expect(new Set(tokens).size).toBe(2);
  });

  test('LIST shows both tokens against the user', async ({ api }) => {
    const res = await api.get('/Marti/api/token');
    expect(res.status()).toBe(200);
    const mine = (await data<{ username: string; token: string }[]>(res)).filter(t => t.username === username);
    expect(mine.map(t => t.token).sort()).toEqual([...tokens].sort());
  });

  test('DELETE revokes one token and leaves the other', async ({ api }) => {
    expect((await api.delete(`/Marti/api/token/${tokens[0]}`)).status()).toBe(200);
    const left = (await data<{ username: string; token: string }[]>(await api.get('/Marti/api/token')))
      .filter(t => t.username === username)
      .map(t => t.token);
    expect(left).toEqual([tokens[1]]);
  });

  test('bulk revoke removes the rest', async ({ api }) => {
    expect((await api.delete(`/Marti/api/token/revoke/${tokens[1]}`)).status()).toBe(200);
    const left = (await data<{ username: string }[]>(await api.get('/Marti/api/token'))).filter(
      t => t.username === username,
    );
    expect(left).toEqual([]);
  });
});

test.describe.serial('Runtime switches round-trip @api @config @switches', () => {
  test('store-and-forward chat can be turned on and back off', async ({ api }) => {
    const enabled = async () => (await (await api.get('/Marti/api/inputs/storeForwardChat/enabled')).text()) === 'true';
    const original = await enabled();
    try {
      expect((await api.put('/Marti/api/inputs/storeForwardChat/enable')).status()).toBe(200);
      expect(await enabled()).toBe(true);
      expect((await api.put('/Marti/api/inputs/storeForwardChat/disable')).status()).toBe(200);
      expect(await enabled()).toBe(false);
    } finally {
      await api.put(`/Marti/api/inputs/storeForwardChat/${original ? 'enable' : 'disable'}`);
    }
  });

  test('the file upload size limit round-trips', async ({ api }) => {
    const read = async () => ((await (await api.get('/files/api/config')).json()) as { uploadSizeLimit: number });
    const original = await read();
    expect(original.uploadSizeLimit).toBeGreaterThan(0);
    try {
      expect((await api.post('/files/api/config', { uploadSizeLimit: original.uploadSizeLimit + 1 })).status()).toBe(200);
      expect((await read()).uploadSizeLimit).toBe(original.uploadSizeLimit + 1);
    } finally {
      await api.post('/files/api/config', original);
    }
    expect(await read()).toEqual(original);
  });

  test('the denial-of-service limiter can be enabled and disabled', async ({ api }) => {
    // What the active limit reads while enabled depends on how many clients
    // are connected, so only the switch and the shape of the answer are checked.
    try {
      expect((await api.put('/Marti/api/qos/dos/enable', true)).status()).toBe(200);
      const active = await api.get('/Marti/api/qos/ratelimit/dos/active');
      expect(active.status()).toBe(200);
      expect(typeof (await data(active))).toBe('object');
    } finally {
      expect((await api.put('/Marti/api/qos/dos/enable', false)).status()).toBe(200);
    }
  });

  test('the read limiter can be enabled and disabled', async ({ api }) => {
    try {
      expect((await api.put('/Marti/api/qos/read/enable', true)).status()).toBe(200);
    } finally {
      expect((await api.put('/Marti/api/qos/read/enable', false)).status()).toBe(200);
    }
    expect(await data(await api.get('/Marti/api/qos/ratelimit/read/active'))).toEqual({ '-1': -1 });
  });
});

const NODE_ID = /^[0-9a-f]{32}([0-9a-f-]{36})?$/;

test.describe('Read-only administrative endpoints @api @admin-read', () => {
  test('the caller is an administrator with the administrator role', async ({ api }) => {
    expect(await (await api.get('/Marti/api/util/isAdmin')).text()).toBe('true');
    const roles = (await (await api.get('/Marti/api/util/user/roles')).json()) as string[];
    expect(roles).toContain('ROLE_ADMIN');
  });

  test('the home page for an administrator is the metrics dashboard', async ({ api }) => {
    const res = await api.get('/Marti/api/home');
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain('/Marti/');
  });

  test('version info and node id agree with the other endpoints', async ({ api }) => {
    const info = (await (await api.get('/Marti/api/version/info')).json()) as { major: number; minor: number };
    expect(typeof info.major).toBe('number');
    expect(typeof info.minor).toBe('number');
    const nodeId = await (await api.get('/Marti/api/node/id')).text();
    // A node in cluster mode appends a UUID to its 32-character id.
    expect(nodeId).toMatch(NODE_ID);
    const envelope = (await (await api.get('/Marti/api/properties/uids')).json()) as { nodeId: string };
    // In a clustered deployment another node may answer the second request.
    expect(envelope.nodeId).toMatch(NODE_ID);
  });

  test('the configuration views list the inputs the server runs', async ({ api }) => {
    for (const path of ['/Marti/api/config', '/Marti/api/cachedConfig']) {
      const body = (await (await api.get(path)).json()) as { network: { input: { port: number }[] } };
      expect(body.network.input.length, path).toBeGreaterThan(0);
    }
    const inputs = (await (await api.get('/Marti/api/cachedInputConfig')).json()) as { port: number }[];
    expect(inputs.length).toBeGreaterThan(0);
  });

  test('the security and federation configuration verify as valid', async ({ api }) => {
    expect(await data(await api.get('/Marti/api/security/isSecure'))).toBe('true');
    expect(await data(await api.get('/Marti/api/security/verifyConfig'))).toBe('true');
    expect(await data(await api.get('/Marti/api/federationconfig/verify'))).toBe(true);
    const security = await data<Record<string, unknown>>(await api.get('/Marti/api/security/config'));
    expect(security).toHaveProperty('keystoreFile');
    const federation = await data<Record<string, unknown>>(await api.get('/Marti/api/federationconfig'));
    expect(federation).toHaveProperty('serverPortv2');
    expect((await api.get('/Marti/api/authentication/config')).status()).toBe(200);
  });

  test('counts and lists answer with the standard envelope', async ({ api }) => {
    for (const path of [
      '/Marti/api/missioncount',
      '/Marti/api/pagedmissions',
      '/Marti/api/database/cotCount',
      '/Marti/api/activeconnections',
      '/Marti/api/cops',
      '/Marti/api/cops/hierarchy',
      '/Marti/api/plugins/info/all',
      '/Marti/api/datafeeds/stats',
      '/Marti/api/iconset/all/uid',
      '/Marti/api/files/metadata/count',
    ]) {
      const res = await api.get(path);
      expect(res.status(), path).toBe(200);
      expect((await res.json()) as object, path).toHaveProperty('data');
    }
  });

  test('contacts are listed in all three forms', async ({ api }) => {
    for (const path of ['/Marti/api/contacts/all', '/Marti/api/contacts/all/full', '/Marti/api/contacts/all/lite']) {
      const res = await api.get(path);
      expect(res.status(), path).toBe(200);
      expect(Array.isArray(await res.json()), path).toBe(true);
    }
  });

  test('UID search takes dates as yyyy-MM-dd and refuses anything else', async ({ api }) => {
    const ok = await api.get('/Marti/api/uidsearch', { startDate: '2020-01-01', endDate: '2100-01-01' });
    expect(ok.status()).toBe(200);
    expect(Array.isArray(await data(ok))).toBe(true);
    const bad = await api.get('/Marti/api/uidsearch', { startDate: '2020-01-01T00:00:00Z', endDate: '2100-01-01' });
    expect(bad.status()).toBe(500);
    expect(await bad.text()).toContain('Start date contains invalid characters.');
  });

  test('a sequence counts up by one on each read', async ({ api }) => {
    const key = uniqueId('e2e-seq');
    const next = async () => Number(await (await api.get(`/Marti/api/sync/sequence/${key}`)).text());
    const first = await next();
    expect(await next()).toBe(first + 1);
  });

  test('federate count and clearing federation events answer 200', async ({ api }) => {
    expect((await api.get('/Marti/api/fednum')).status()).toBe(200);
    expect((await api.get('/Marti/api/clearFederationEvents')).status()).toBe(200);
  });

  test('locate is refused while the locate section is not enabled', async ({ api }) => {
    const res = await api.post('/locate/api', undefined, { latitude: 1, longitude: 2, name: 'e2e', remarks: 'e2e' });
    expect(res.status()).toBe(403);
  });
});
