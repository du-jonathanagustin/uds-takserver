/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { FederationApi, type FederationOutgoing } from '../../src/api/FederationApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for a federation outgoing connection, run as an ordered
 * lifecycle: a real connection is created on the server, read back, listed,
 * updated, deleted, and confirmed gone — the shape of an operator wiring up a
 * peer TAK server. Serial so each step builds on the last; the unique name makes
 * the journey repeatable and parallel-safe, and afterAll guarantees no orphan is
 * left behind even if a step fails.
 *
 * An outgoing connection is a uniquely-named sub-entity of the (singleton)
 * federation config, so the test never depends on global emptiness and leaves no
 * global state changed once its own connection is removed.
 *
 * The server validates displayName against `^[A-Za-z0-9_\s]+$` (letters, digits,
 * underscores, spaces; max 30), so the hyphens uniqueId() produces are folded to
 * underscores to yield a legal, still-unique name.
 */
test.describe.serial('Federation outgoing-connection CRUD journey @api @crud @federation', () => {
  const name = uniqueId('e2e-federation').replace(/-/g, '_');

  const initial: FederationOutgoing = {
    displayName: name,
    address: 'fed.example.com',
    port: 9001,
    enabled: false,
    protocolVersion: 2,
    reconnectInterval: 30,
    maxRetries: 3,
    unlimitedRetries: false,
    useToken: false,
    tls: true,
  };
  const updated: FederationOutgoing = {
    ...initial,
    address: 'fed2.example.com',
    port: 9002,
    reconnectInterval: 45,
    maxRetries: 5,
  };

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new FederationApi(client).remove(name).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 200 and echoes the connection', async ({ api }) => {
    const res = await new FederationApi(api).create(initial);
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(body.data.displayName).toBe(name);
    expect(body.data.address).toBe('fed.example.com');
    expect(body.data.port).toBe(9001);
  });

  test('READ returns the created connection', async ({ api }) => {
    const res = await new FederationApi(api).get(name);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.displayName).toBe(name);
    expect(body.data.address).toBe('fed.example.com');
    expect(body.data.port).toBe(9001);
    expect(body.data.protocolVersion).toBe(2);
  });

  test('LIST includes the connection', async ({ api }) => {
    const res = await new FederationApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.map((c: { displayName: string }) => c.displayName)).toContain(name);
  });

  test('UPDATE persists the new values', async ({ api }) => {
    const federation = new FederationApi(api);
    const put = await federation.update(initial, updated);
    expect(put.status(), await put.text()).toBe(200);
    expect((await put.json()).data.address).toBe('fed2.example.com');

    const body = await (await federation.get(name)).json();
    expect(body.data.address).toBe('fed2.example.com');
    expect(body.data.port).toBe(9002);
    expect(body.data.reconnectInterval).toBe(45);
    expect(body.data.maxRetries).toBe(5);
  });

  test('DELETE removes the connection', async ({ api }) => {
    const res = await new FederationApi(api).remove(name);
    expect(res.status()).toBe(200);
    expect((await res.json()).data).toBe(true);
  });

  test('READ after delete returns 200 with no connection', async ({ api }) => {
    const res = await new FederationApi(api).get(name);
    expect(res.status()).toBe(200);
    // A deleted connection is simply absent: the server still answers 200 but
    // omits the `data` field rather than returning 404/410.
    expect((await res.json()).data).toBeUndefined();
  });

  test('LIST after delete excludes the connection', async ({ api }) => {
    const res = await new FederationApi(api).list();
    expect(res.status()).toBe(200);
    const names = ((await res.json()).data ?? []).map((c: { displayName: string }) => c.displayName);
    expect(names).not.toContain(name);
  });
});
