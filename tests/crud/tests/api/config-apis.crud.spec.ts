/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { QosApi, type RateLimitRule } from '../../src/api/QosApi.js';
import { VbmApi, type VbmConfig } from '../../src/api/VbmApi.js';

/**
 * Runtime configuration surfaces that take effect without a restart: the QoS rate
 * limiters and the VBM sharing toggles. Both were reachable from the admin console
 * but had no API coverage.
 *
 * Each suite captures the server's current state first and restores it afterwards,
 * so running these against a real deployment leaves no trace.
 */

test.describe.serial('VBM configuration @api @config @vbm', () => {
  let original: VbmConfig;

  test.beforeAll(async () => {
    const client = await ApiClient.createAuthenticated();
    original = await new VbmApi(client).config();
    await client.dispose();
  });

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new VbmApi(client).write(original).catch(() => {});
    await client.dispose();
  });

  test('defaults match the vbm element declared in CoreConfig.xsd', async ({ api }) => {
    const config = await new VbmApi(api).config();
    // disableSASharing defaults to true in the schema; the API calls it sadisabled.
    expect(config.sadisabled).toBe(true);
    expect(config.chatDisabled).toBe(false);
    expect(config.vbmEnabled).toBe(false);
  });

  test('enabling VBM with chat sharing disabled round-trips', async ({ api }) => {
    const vbm = new VbmApi(api);
    const response = await vbm.write({
      vbmEnabled: true,
      chatDisabled: true,
      sadisabled: false,
      ismStrictEnforcing: false,
    });
    expect(response.status()).toBe(200);

    const config = await vbm.config();
    expect(config.vbmEnabled).toBe(true);
    expect(config.chatDisabled).toBe(true);
    expect(config.sadisabled).toBe(false);
  });

  test('the configuration can be restored to the original document', async ({ api }) => {
    const vbm = new VbmApi(api);
    expect((await vbm.write(original)).status()).toBe(200);
    expect(await vbm.config()).toEqual(original);
  });
});

test.describe.serial('QoS rate limiting @api @config @qos', () => {
  let originalRules: RateLimitRule[] | undefined;

  test.beforeAll(async () => {
    const client = await ApiClient.createAuthenticated();
    originalRules = (await new QosApi(client).configuration()).deliveryRateLimiter?.rateLimitRule;
    await client.dispose();
  });

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const qos = new QosApi(client);
    if (originalRules?.length) await qos.setRules('delivery', originalRules).catch(() => {});
    await qos.enable('delivery', false).catch(() => {});
    await client.dispose();
  });

  test('conf reports the three limiters with their tiers', async ({ api }) => {
    const config = await new QosApi(api).configuration();
    expect(config.deliveryRateLimiter, 'delivery limiter is present').toBeDefined();
    const rules = config.deliveryRateLimiter?.rateLimitRule ?? [];
    expect(rules.length, 'ships with default tiers').toBeGreaterThan(0);
    expect(rules[0]).toHaveProperty('clientThresholdCount');
    expect(rules[0]).toHaveProperty('reportingRateLimitSeconds');
  });

  test('the active limit is reported separately from the configured tiers', async ({ api }) => {
    // With no clients connected the server reports the sentinel -1 rather than a
    // tier, which is why "active" and "configured" are distinct endpoints.
    const response = await new QosApi(api).activeLimit('delivery');
    expect(response.status()).toBe(200);
    expect(await response.json()).toHaveProperty('data');
  });

  test('enabling delivery rate limiting takes effect immediately', async ({ api }) => {
    const qos = new QosApi(api);
    expect((await qos.enable('delivery', true)).status()).toBe(200);
    expect((await qos.configuration()).deliveryRateLimiter?.enabled).toBe(true);
  });

  test('a custom tier replaces the shipped tiers', async ({ api }) => {
    const qos = new QosApi(api);
    const custom: RateLimitRule[] = [{ clientThresholdCount: 250, reportingRateLimitSeconds: 120 }];
    expect((await qos.setRules('delivery', custom)).status()).toBe(200);

    const rules = (await qos.configuration()).deliveryRateLimiter?.rateLimitRule ?? [];
    expect(rules).toEqual(custom);
  });

  test('disabling delivery rate limiting takes effect immediately', async ({ api }) => {
    const qos = new QosApi(api);
    expect((await qos.enable('delivery', false)).status()).toBe(200);
    expect((await qos.configuration()).deliveryRateLimiter?.enabled).toBe(false);
  });
});
