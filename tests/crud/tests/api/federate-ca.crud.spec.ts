/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { FederateCaApi } from '../../src/api/FederateCaApi.js';

/**
 * Section 12 of the Configuration Guide beyond the outgoing connection that
 * federation.crud.spec.ts already covers: the federate trust store (12.3), the
 * federated group mapping (12.5), and the hop limit on a CA.
 *
 * The mapping is created and removed within the run, and the hop limit is restored,
 * so the suite is safe against a real deployment.
 */
test.describe.serial('Federate CA configuration @api @crud @federation', () => {
  let caId: string;
  let originalMaxHops: number | undefined;

  test.beforeAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const cas = await new FederateCaApi(client).trustedCas();
    caId = cas[0]?.fingerPrint ?? '';
    originalMaxHops = cas[0]?.maxHops;
    await client.dispose();
  });

  test.afterAll(async () => {
    if (!caId) return;
    const client = await ApiClient.createAuthenticated();
    const api = new FederateCaApi(client);
    await api.unmapGroup(caId, '__ANON__', 'INBOUND').catch(() => {});
    if (typeof originalMaxHops === 'number') await api.setMaxHops(caId, originalMaxHops).catch(() => {});
    await client.dispose();
  });

  test('the trust store exposes the CA with a fingerPrint', async ({ api }) => {
    const cas = await new FederateCaApi(api).trustedCas();
    expect(cas.length, 'the server trusts at least its own CA').toBeGreaterThan(0);
    // Capital P: reading `fingerprint` yields undefined and every later call fails
    // with no useful message.
    expect(cas[0].fingerPrint).toMatch(/^[0-9A-F]{2}(:[0-9A-F]{2})+$/);
    expect(cas[0].issuerDN).toContain('CN=');
  });

  test('a CA lists its group mappings', async ({ api }) => {
    // Empty on a server with no federateCA configured. A deployment that maps
    // groups onto its CA in CoreConfig starts with those.
    expect(Array.isArray(await new FederateCaApi(api).mappings(caId))).toBe(true);
  });

  test('CREATE maps a group onto the CA for one direction', async ({ api }) => {
    const federation = new FederateCaApi(api);
    const response = await federation.mapGroup({ caId, group: '__ANON__', direction: 'INBOUND' });
    expect(response.status()).toBe(200);

    const mappings = await federation.mappings(caId);
    expect(mappings).toContainEqual({ caId, group: '__ANON__', direction: 'INBOUND' });
  });

  test('the hop limit persists onto the certificate record', async ({ api }) => {
    const federation = new FederateCaApi(api);
    expect((await federation.setMaxHops(caId, 3)).status()).toBe(200);

    const ca = (await federation.trustedCas()).find(c => c.fingerPrint === caId);
    expect(ca?.maxHops).toBe(3);
  });

  test('DELETE removes the mapping, addressed by group and direction', async ({ api }) => {
    const federation = new FederateCaApi(api);
    const response = await federation.unmapGroup(caId, '__ANON__', 'INBOUND');
    expect(response.status()).toBe(200);
    expect(await federation.mappings(caId)).toEqual([]);
  });
});
