/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { uniqueId } from '../../src/unique.js';
import { userManagementBase } from '../../src/api/UserManagementApi.js';
import { passwordGrantAvailable } from '../../src/config.js';

/**
 * Security: TAK Server's password-complexity policy, verified at the REST layer.
 * The rule is the one decompiled from tak.server.util.PasswordUtils:
 *   ^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[special])(?=[^'"]+$)(?=\S+$).{15,}$
 * i.e. >=15 chars with an upper, lower, digit and special char (no quotes/space).
 *
 * Every case here is REJECTED before a user is created, so the suite is stateless
 * and repeatable. Usernames are alphanumeric (TAK enforces a separate username
 * policy) and unique so parallel runs never collide.
 */
const COMPLEXITY_ERROR = 'Password complexity check failed';
const userName = () => uniqueId('e2epol').replace(/-/g, '');

const NON_COMPLIANT: ReadonlyArray<{ password: string; missing: string }> = [
  { password: 'atakatak', missing: 'upper, digit, special and length' },
  { password: 'Sh0rt!Password', missing: 'length (<15)' },
  { password: 'alllowercasenumber1!!', missing: 'an uppercase letter' },
  { password: 'ALLUPPERCASENUMBER1!!', missing: 'a lowercase letter' },
  { password: 'NoDigitsButPlentyLong!', missing: 'a digit' },
  { password: 'NoSpecialCharsLong1234', missing: 'a special character' },
];

test.describe('Password complexity policy @api @security', () => {
  test.skip(!passwordGrantAvailable, 'needs a file-auth admin password; this deployment signs in with a certificate');
  for (const { password, missing } of NON_COMPLIANT) {
    test(`rejects a password missing ${missing}`, async ({ api }) => {
      const response = await api.post(`${userManagementBase()}/new-user`, { username: userName(), password });
      expect(response.status()).toBe(400);
      expect(await response.text()).toContain(COMPLEXITY_ERROR);
    });
  }

  test('a compliant password is not rejected for complexity', async ({ api, creds }) => {
    const username = userName();
    const response = await api.post(`${userManagementBase()}/new-user`, { username, password: creds.admin.password });
    // May still fail for unrelated backend reasons — but never the complexity check.
    expect(await response.text()).not.toContain(COMPLEXITY_ERROR);
    if (response.ok()) await api.delete(`${userManagementBase()}/delete-user/${username}`).catch(() => {});
  });
});
