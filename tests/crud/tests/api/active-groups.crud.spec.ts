/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { randomUUID } from 'node:crypto';
import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { FileUserApi } from '../../src/api/FileUserApi.js';
import { passwordGrantAvailable } from '../../src/config.js';
import { uniqueId } from '../../src/unique.js';

interface Group {
  name: string;
  direction: string;
  bitpos: number;
  active: boolean;
}

/**
 * A user choosing which of their groups are active. The two routes act on the
 * caller, so the journey signs in as a throwaway user and never changes the
 * groups of the identity the rest of the suite runs as.
 */
test.describe.serial('Active groups journey @api @crud @groups', () => {
  test.skip(!passwordGrantAvailable, 'the routes act on the caller, so the journey needs a password login for a throwaway user');

  const username = `e2eact${randomUUID().replace(/-/g, '').slice(0, 8)}`;
  const password = 'Foundry-TAK-2026!';
  const first = uniqueId('e2e-act-a');
  const second = uniqueId('e2e-act-b');
  let user: ApiClient;

  const groups = async (useCache: boolean): Promise<Group[]> =>
    ((await (await user.get('/Marti/api/groups/all', { useCache })).json()) as { data: Group[] }).data;
  const activeNames = async () => [...new Set((await groups(true)).filter(g => g.active).map(g => g.name))].sort();

  test.beforeAll(async () => {
    const admin = await ApiClient.createAuthenticated();
    const created = await new FileUserApi(admin).create(username, { password, groupList: [first, second] });
    expect(created.status(), await created.text()).toBe(200);
    await admin.dispose();
    user = await ApiClient.createForUser(username, password);
  });

  test.afterAll(async () => {
    await user?.dispose();
    const admin = await ApiClient.createAuthenticated();
    await new FileUserApi(admin).remove(username).catch(() => {});
    await admin.dispose();
  });

  test('both groups start active', async () => {
    expect(await activeNames()).toEqual([first, second].sort());
  });

  test('UPDATE by name leaves one group active', async () => {
    const choice = [
      { name: first, direction: 'IN', active: true },
      { name: first, direction: 'OUT', active: true },
      { name: second, direction: 'IN', active: false },
      { name: second, direction: 'OUT', active: false },
    ];
    expect((await user.put('/Marti/api/groups/active', choice)).status()).toBe(200);
    expect(await activeNames()).toEqual([first]);
  });

  test('UPDATE by bit position selects the other group', async () => {
    const bit = (await groups(false)).find(g => g.name === second)!.bitpos;
    expect((await user.put('/Marti/api/groups/activebits', [bit])).status()).toBe(200);
    expect(await activeNames()).toEqual([second]);
  });

  test('naming a group the user is not in does not put the user in it', async () => {
    // The request is accepted and the name lands in the user's cached
    // selection, which the server reconciles against real membership at the
    // next sign-in. The groups the user actually has do not change.
    const foreign = uniqueId('e2e-notmine');
    const res = await user.put('/Marti/api/groups/active', [{ name: foreign, direction: 'OUT', active: true }]);
    expect(res.status()).toBe(200);
    expect([...new Set((await groups(false)).map(g => g.name))].sort()).toEqual([first, second].sort());
  });

  test('a user who is not an administrator cannot write the directory configuration', async () => {
    expect((await user.put('/Marti/api/authentication/config', {})).status()).toBe(403);
  });
});
