/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Group Assignment by Input (Configuration Guide): an input's <filtergroup>
 * routes the traffic arriving on that input into a named group instead of the
 * anonymous group. This journey binds an input to a filter group and removes it.
 *
 * The create response echoes the stored input (the list endpoint is config-vs-grid
 * and does not reflect runtime-added inputs), so the binding is asserted there.
 * Repeatable — unique input name + cleanup.
 */
test.describe.serial('Group assignment by input @api @journey', () => {
  const name = uniqueId('e2ega').replace(/-/g, '');
  const group = 'TEST1';

  test.afterAll(async () => {
    const api = await ApiClient.createAuthenticated();
    await api.delete(`/Marti/api/inputs/${name}`).catch(() => {});
    await api.dispose();
  });

  test('bind an input to a filter group', async ({ api }) => {
    const res = await api.post('/Marti/api/inputs', {
      name,
      protocol: 'stcp',
      port: 18056,
      auth: 'ANONYMOUS',
      anongroup: true,
      archive: false,
      filtergroup: [group],
    });
    expect(res.status(), await res.text()).toBe(200);
    const data = (await res.json()).data;
    expect(data.name).toBe(name);
    expect(data.filtergroup, 'input is bound to the filter group').toContain(group);
  });

  test('remove the input', async ({ api }) => {
    expect((await api.delete(`/Marti/api/inputs/${name}`)).status()).toBe(200);
  });
});
