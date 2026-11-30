/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { UserManagementApi } from '../../src/api/UserManagementApi.js';
import { requestToken } from '../../src/auth/TokenProvider.js';
import { uniqueId } from '../../src/unique.js';
import { passwordGrantAvailable } from '../../src/config.js';

/**
 * Section 17 of the Configuration Guide, driven through the API the User
 * Management UI sits on: create an account, prove it can log in, move it between
 * groups, rotate its password, and delete it.
 *
 * The account is exercised through the real OAuth password grant at each step, so
 * the assertions are about whether the user can actually authenticate rather than
 * whether an endpoint returned 200.
 */
test.describe.serial('User management CRUD journey @api @crud @users', () => {
  test.skip(!passwordGrantAvailable, 'needs a file-auth admin password; this deployment signs in with a certificate');
  const username = uniqueId('e2euser').replace(/[^a-zA-Z0-9]/g, '');
  const initialPassword = 'CrudOps!2026xyz';
  const rotatedPassword = 'Rotated!2026xyz';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new UserManagementApi(client).remove(username).catch(() => {});
    await client.dispose();
  });

  test('CREATE adds a file-based user', async ({ api }) => {
    const response = await new UserManagementApi(api).create({
      username,
      password: initialPassword,
      groupList: ['__ANON__'],
    });
    expect(response.status()).toBe(200);
  });

  test('LIST includes the new user alongside admin', async ({ api }) => {
    const names = await new UserManagementApi(api).usernames();
    expect(names).toContain(username);
    expect(names, 'the administrator account is untouched').toContain('admin');
  });

  test('the new user can obtain a token with its password', async () => {
    const { status, body } = await requestToken(username, initialPassword);
    expect(status).toBe(200);
    expect(body.access_token, 'a real grant, not just a 200').toBeTruthy();
  });

  test('READ returns the three group lists the guide describes', async ({ api }) => {
    const groups = await new UserManagementApi(api).groups(username);
    expect(groups?.groupList).toEqual(['__ANON__']);
    expect(groups?.groupListIN).toEqual([]);
    expect(groups?.groupListOUT).toEqual([]);
  });

  test('UPDATE moves the user into the inbound-only list', async ({ api }) => {
    const users = new UserManagementApi(api);
    const response = await users.updateGroups({
      username,
      groupList: ['__ANON__'],
      groupListIN: ['__ANON__'],
      groupListOUT: [],
    });
    expect(response.status()).toBe(200);

    const groups = await users.groups(username);
    expect(groups?.groupListIN).toEqual(['__ANON__']);
  });

  test('PASSWORD CHANGE takes effect and retires the old credential', async ({ api }) => {
    const response = await new UserManagementApi(api).changePassword(username, rotatedPassword);
    expect(response.status()).toBe(200);

    const rotated = await requestToken(username, rotatedPassword);
    expect(rotated.status, 'the new password works').toBe(200);

    const stale = await requestToken(username, initialPassword);
    expect(stale.status, 'the old password no longer works').toBe(401);
  });

  test('DELETE removes the user and its ability to authenticate', async ({ api }) => {
    const users = new UserManagementApi(api);
    const response = await users.remove(username);
    expect(response.status()).toBe(200);

    expect(await users.usernames()).not.toContain(username);

    const afterDelete = await requestToken(username, rotatedPassword);
    expect(afterDelete.status, 'a deleted account cannot log in').toBe(401);
  });
});
