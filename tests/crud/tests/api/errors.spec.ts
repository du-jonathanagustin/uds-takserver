/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { uniqueId } from '../../src/unique.js';
import { config, REJECTED_STATUSES } from '../../src/config.js';
import { userManagementBase } from '../../src/api/UserManagementApi.js';

/**
 * Negative / error-path behaviour. Read-only or reject-only against unique,
 * non-existent identifiers, so nothing is created and the suite is repeatable.
 */
test.describe('Error paths @api @negative', () => {
  test('a non-existent mission is 404 or 410 Gone', async ({ api }) => {
    const response = await api.get(`/Marti/api/missions/${uniqueId('e2e-absent')}`);
    expect([404, 410]).toContain(response.status());
  });

  test('an unauthenticated request is forbidden', async ({ anonApi }) => {
    test.skip(!config.anonymousBaseURL, 'set TAK_HTTPS_URL to test requests that carry no credentials');
    const response = await anonApi.get('/Marti/api/version');
    expect(REJECTED_STATUSES).toContain(response.status());
  });

  test('a malformed create body is a client error (4xx, not 5xx)', async ({ api }) => {
    const response = await api.post(`${userManagementBase()}/new-user`, { nonsense: true });
    expect(response.status(), await response.text()).toBeGreaterThanOrEqual(400);
    expect(response.status()).toBeLessThan(500);
  });

  test('a bad OAuth grant type is rejected', async ({ anonApi }) => {
    test.skip(!config.anonymousBaseURL, 'set TAK_HTTPS_URL to test requests that carry no credentials');
    const response = await anonApi.post('/oauth/token');
    expect(response.ok()).toBeFalsy();
  });
});
