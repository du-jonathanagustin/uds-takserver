/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { FederationApi, type FederationOutgoing } from '../../src/api/FederationApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * The connection-status half of section 12.4. federation.crud.spec.ts covers the
 * outgoing connection as a resource; this covers the separate status route the
 * console's toggle drives, where enabling and disabling happen without rewriting
 * the connection.
 *
 * The peer address is in the TEST-NET-3 documentation range, so nothing here tries
 * to reach a real host.
 */
test.describe.serial('Federation connection status @api @crud @federation', () => {
  // The server validates the name against ^[A-Za-z0-9_\s]+$ with a 30 char limit.
  const displayName = uniqueId('e2estatus').replace(/[^A-Za-z0-9_]/g, '').slice(0, 30);

  const connection: FederationOutgoing = {
    displayName,
    address: '203.0.113.50',
    port: 9001,
    protocolVersion: 2,
    reconnectInterval: 30,
    enabled: true,
  };

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new FederationApi(client).remove(displayName).catch(() => {});
    await client.dispose();
  });

  test('an unknown connection has no status', async ({ api }) => {
    const response = await new FederationApi(api).status(displayName);
    expect(response.status()).toBe(404);
  });

  test('CREATE makes the connection addressable by the status route', async ({ api }) => {
    const federation = new FederationApi(api);
    expect((await federation.create(connection)).status()).toBe(200);

    const response = await federation.status(displayName);
    expect(response.status()).toBe(200);

    // The status payload carries runtime identity the resource body does not.
    const body = (await response.json()) as { data?: { connection?: { connectionId?: string } } };
    expect(body.data?.connection?.connectionId, 'a runtime connection id').toBeTruthy();
  });

  test('DISABLE through the status route flips enabled on the resource', async ({ api }) => {
    const federation = new FederationApi(api);
    expect((await federation.setStatus(displayName, false)).status()).toBe(200);

    const read = await federation.get(displayName);
    const body = (await read.json()) as { data?: { enabled?: boolean } };
    expect(body.data?.enabled).toBe(false);
  });

  test('ENABLE through the status route restores it', async ({ api }) => {
    const federation = new FederationApi(api);
    expect((await federation.setStatus(displayName, true)).status()).toBe(200);

    const read = await federation.get(displayName);
    const body = (await read.json()) as { data?: { enabled?: boolean } };
    expect(body.data?.enabled).toBe(true);
  });
});
