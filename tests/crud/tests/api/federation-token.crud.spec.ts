/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { FederationTokenApi } from '../../src/api/FederationTokenApi.js';

/**
 * Section 12.6 of the Configuration Guide: federation token authentication, where a
 * federate presents a token instead of a client certificate. Both generators are
 * covered - the manual one that hands a token back, and the variant that also
 * persists it.
 */
test.describe.serial('Federation token generation @api @crud @federation', () => {
  const savedTokens: string[] = [];

  test.afterAll(async () => {
    // A saved token becomes a <federate> entry in CoreConfig, and any such entry
    // makes GET /Marti/api/federates answer 500. Leaving one behind would break an
    // unrelated surface test, so the suite undoes what it created.
    const client = await ApiClient.createAuthenticated();
    const tokens = new FederationTokenApi(client);
    for (const token of savedTokens) await tokens.remove(token).catch(() => {});
    await client.dispose();
  });

  test('GENERATE issues a signed JWT with the requested expiration', async ({ api }) => {
    const issued = await new FederationTokenApi(api).issue({
      attributes: { sub: 'federate-alpha' },
      expiration: 30,
    });

    expect(issued.token, 'three dot-separated segments').toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(issued.expiration).toBe(30);
  });

  test('GENERATE AND SAVE answers with the same response shape', async ({ api }) => {
    const response = await new FederationTokenApi(api).generateAndSave({
      attributes: { sub: 'federate-bravo' },
      expiration: 30,
    });
    expect(response.status()).toBe(200);

    const body = (await response.json()) as { data: { token: string; expiration: number } };
    expect(body.data.token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(body.data.expiration).toBe(30);
    savedTokens.push(body.data.token);
  });

  test('a saved token federate makes the federate listing fail until it is removed', async ({ api }) => {
    // Server defect, pinned so it is not rediscovered: while a token federate exists,
    // listing federates answers 500. The entry is keyed by the token string.
    const tokens = new FederationTokenApi(api);
    expect(savedTokens.length, 'the previous step saved a token').toBeGreaterThan(0);

    const whileSaved = await api.get('/Marti/api/federates');
    expect(whileSaved.status()).toBe(500);

    for (const token of savedTokens.splice(0)) {
      expect((await tokens.remove(token)).status()).toBe(200);
    }

    const afterRemoval = await api.get('/Marti/api/federates');
    expect(afterRemoval.status()).toBe(200);
  });

  test('the standard exp claim is not derived from the requested expiration', async ({ api }) => {
    // Vendor behaviour worth pinning: the payload carries the request's day count as a
    // custom `expiration` claim and leaves the registered `exp` claim at 0, so anything
    // validating this token by the standard claim alone would treat it as expired.
    const issued = await new FederationTokenApi(api).issue({
      attributes: { sub: 'federate-charlie' },
      expiration: 30,
    });
    const claims = FederationTokenApi.claims(issued.token);

    expect(claims.expiration).toBe(30);
    expect(claims.exp).toBe(0);
    expect(typeof claims.iat, 'issued-at is populated').toBe('number');
  });

  test('a request without a body is rejected', async ({ api }) => {
    const response = await api.post('/Marti/api/generateFederationJwtToken');
    expect(response.status()).toBe(400);
    const body = (await response.json()) as { message?: string };
    expect(body.message).toMatch(/Invalid Request Body/i);
  });
});
