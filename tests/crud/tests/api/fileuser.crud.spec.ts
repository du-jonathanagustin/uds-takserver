/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { FileUserApi } from '../../src/api/FileUserApi.js';
import { uniqueId } from '../../src/unique.js';
import { passwordGrantAvailable } from '../../src/config.js';

/**
 * Full CRUD user journey for a File User (tag `file-user-account-management-api`,
 * resource `FileUser`), run as an ordered lifecycle: a real file-backed user is
 * created on the server, read back, listed, moved to a new group, re-passworded,
 * deleted, and confirmed gone — the shape of an operator managing a local account.
 * Serial so each step builds on the last; the unique username + group names make the
 * journey repeatable and parallel-safe, and afterAll guarantees no orphan is left
 * behind even if a step fails.
 *
 * Every status code and body shape asserted below was observed live: CREATE/UPDATE/
 * DELETE all return 200 with an empty body; the group side-effect groups are ephemeral
 * (removed once their last member leaves), so deleting the user leaves no orphan.
 * "Gone" is proven by list-users no longer containing the user AND a second delete
 * returning 400 "User not found!" — the get-groups-for-user endpoint 500s on a missing
 * user (server-side NPE), so it is not used as the gone signal.
 */
test.describe.serial('FileUser CRUD journey @api @crud @fileuser', () => {
  test.skip(!passwordGrantAvailable, 'needs a file-auth admin password; this deployment signs in with a certificate');
  const username = uniqueId('e2e-fileuser');
  const initialGroup = uniqueId('e2e-fugrp-init');
  const updatedGroup = uniqueId('e2e-fugrp-upd');
  // TAK complexity: >=15 chars incl. upper, lower, digit, special. Throwaway test creds.
  const password = 'Foundry-TAK-2026!';
  const rotatedPassword = 'Foundry-TAK-2026-Rotated!';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new FileUserApi(client).remove(username).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 200', async ({ api }) => {
    const res = await new FileUserApi(api).create(username, { password, groupList: [initialGroup] });
    expect(res.status(), await res.text()).toBe(200);
  });

  test('READ returns the created user with its group', async ({ api }) => {
    const res = await new FileUserApi(api).getGroups(username);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.username).toBe(username);
    expect(body.groupList).toContain(initialGroup);
    expect(body.groupListIN).toEqual([]);
    expect(body.groupListOUT).toEqual([]);
  });

  test('LIST users includes the user', async ({ api }) => {
    const res = await new FileUserApi(api).listUsers();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.map((u: { username: string }) => u.username)).toContain(username);
  });

  test('LIST group names includes the user group', async ({ api }) => {
    const res = await new FileUserApi(api).listGroupNames();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.map((g: { groupname: string }) => g.groupname)).toContain(initialGroup);
  });

  test('GROUP membership lists the user', async ({ api }) => {
    const res = await new FileUserApi(api).usersInGroup(initialGroup);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.groupname).toBe(initialGroup);
    expect(body.usersInGroupList).toContain(username);
  });

  test('UPDATE groups moves the user to a new group', async ({ api }) => {
    const users = new FileUserApi(api);
    const put = await users.updateGroups(username, { groupList: [updatedGroup] });
    expect(put.status(), await put.text()).toBe(200);
    const body = await (await users.getGroups(username)).json();
    expect(body.groupList).toContain(updatedGroup);
    expect(body.groupList).not.toContain(initialGroup);
  });

  test('UPDATE password succeeds', async ({ api }) => {
    const res = await new FileUserApi(api).changePassword(username, rotatedPassword);
    expect(res.status(), await res.text()).toBe(200);
  });

  test('DELETE removes the user', async ({ api }) => {
    const res = await new FileUserApi(api).remove(username);
    expect(res.status()).toBe(200);
  });

  test('VERIFY gone: not listed and re-delete is 400', async ({ api }) => {
    const users = new FileUserApi(api);
    const list = await users.listUsers();
    expect(list.status()).toBe(200);
    const body = await list.json();
    expect(body.map((u: { username: string }) => u.username)).not.toContain(username);

    const reDelete = await users.remove(username);
    expect(reDelete.status()).toBe(400);
    expect(await reDelete.text()).toContain('User not found');
  });
});
