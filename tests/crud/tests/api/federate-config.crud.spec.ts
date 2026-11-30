/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { FederateApi } from '../../src/api/FederateApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Federate-scoped configuration from section 12: the group map, the per-connection
 * mission settings, and the outbound hop limits. These attach to an individual
 * federate rather than to a CA, which FederateCaApi covers.
 *
 * Every endpoint here answers for a federate id the server has never seen, returning
 * an empty projection rather than 404. That is what makes them exercisable without a
 * second server, and it is asserted rather than assumed.
 */
test.describe.serial('Federate configuration @api @crud @federation', () => {
  const federateId = uniqueId('e2efed').replace(/[^A-Za-z0-9]/g, '');

  test('the group map of an unknown federate is empty, not missing', async ({ api }) => {
    const response = await new FederateApi(api).groupsMap(federateId);
    expect(response.status()).toBe(200);
    const body = (await response.json()) as { data?: Record<string, unknown> };
    expect(body.data).toEqual({});
  });

  test('the hop limits of an unknown federate are empty, not missing', async ({ api }) => {
    const response = await new FederateApi(api).hopLimits(federateId);
    expect(response.status()).toBe(200);
    const body = (await response.json()) as { data?: unknown[] };
    expect(body.data).toEqual([]);
  });

  test('MAP GROUP attaches a group to the federate for one direction', async ({ api }) => {
    const response = await new FederateApi(api).mapGroup({
      federateId,
      group: '__ANON__',
      direction: 'INBOUND',
    });
    expect(response.status()).toBe(200);
    // The server echoes the group it stored.
    const body = (await response.json()) as { data?: string };
    expect(body.data).toBe('__ANON__');
  });

  test('MISSIONS accepts the per-connection settings and echoes them back', async ({ api }) => {
    const response = await new FederateApi(api).setMissions(federateId, {
      missionFederateDefault: true,
      missions: [],
    });
    expect(response.status()).toBe(200);

    const body = (await response.json()) as { data?: { missionFederateDefault?: boolean } };
    expect(body.data?.missionFederateDefault).toBe(true);
  });

  test('GROUP CONFIG answers without a body', async ({ api }) => {
    // The endpoint takes no request body at all; posting one is unnecessary.
    const response = await new FederateApi(api).groupConfig();
    expect(response.status()).toBe(200);
  });

  test('DROP HOP LIMIT addresses the group as a query parameter', async ({ api }) => {
    const response = await new FederateApi(api).removeHopLimit(federateId, '__ANON__');
    expect(response.status()).toBe(200);
  });
});
