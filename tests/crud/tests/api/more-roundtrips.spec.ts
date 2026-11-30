/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { CiTrapReportApi } from '../../src/api/CiTrapReportApi.js';
import { QosApi, type RateLimitRule } from '../../src/api/QosApi.js';
import { uniqueId } from '../../src/unique.js';

const body = async <T>(response: { json(): Promise<unknown> }): Promise<T> =>
  ((await response.json()) as { data: T }).data;

test.describe.serial('Read rate limiter tiers @api @config @qos', () => {
  let original: RateLimitRule[] | undefined;

  test.beforeAll(async () => {
    const client = await ApiClient.createAuthenticated();
    original = (await new QosApi(client).configuration()).readRateLimiter?.rateLimitRule;
    await client.dispose();
  });

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const qos = new QosApi(client);
    if (original?.length) await qos.setRules('read', original).catch(() => {});
    await qos.enable('read', false).catch(() => {});
    await client.dispose();
  });

  test('a custom tier replaces the shipped read tiers and can be put back', async ({ api }) => {
    const qos = new QosApi(api);
    const custom: RateLimitRule[] = [{ clientThresholdCount: 300, reportingRateLimitSeconds: 90 }];
    expect((await qos.setRules('read', custom)).status()).toBe(200);
    expect((await qos.configuration()).readRateLimiter?.rateLimitRule).toEqual(custom);
    expect((await qos.activeLimit('read')).status()).toBe(200);
    if (original?.length) {
      expect((await qos.setRules('read', original)).status()).toBe(200);
      expect((await qos.configuration()).readRateLimiter?.rateLimitRule).toEqual(original);
    }
  });
});

test.describe.serial('Incident report attachment @api @crud @citrap', () => {
  const id = uniqueId('e2e-citrap-att');
  const clientUid = 'e2e-citrap-att-client';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new CiTrapReportApi(client).remove(id, clientUid).catch(() => {});
    await client.dispose();
  });

  const attachment = Buffer.from('attachment written by the API suite\n');
  const named = { 'Content-Disposition': 'attachment; filename="e2e-note.txt"' };

  test('an attachment is added to an existing report', async ({ api }) => {
    const reports = new CiTrapReportApi(api);
    expect((await reports.create(id, { clientUid })).status()).toBe(201);
    const res = await api.postRaw(`/Marti/api/citrap/${id}/attachment`, attachment, 'application/octet-stream', { clientUid }, named);
    expect(res.status(), await res.text()).toBe(200);
    // The report is a mission package; the attachment becomes a file inside it.
    const report = await reports.getReport(id, clientUid);
    expect(report.status()).toBe(200);
    expect((await report.body()).includes(Buffer.from('e2e-note.txt'))).toBe(true);
  });

  test('an attachment with no file name, or for a report that does not exist, is refused', async ({ api }) => {
    const unnamed = await api.postRaw(`/Marti/api/citrap/${id}/attachment`, attachment, 'application/octet-stream', { clientUid });
    expect(unnamed.status()).toBe(400);
    const missing = await api.postRaw(
      `/Marti/api/citrap/${uniqueId('e2e-noreport')}/attachment`, attachment, 'application/octet-stream', { clientUid }, named,
    );
    expect(missing.status()).toBe(404);
  });

  test('DELETE the report', async ({ api }) => {
    expect((await new CiTrapReportApi(api).remove(id, clientUid)).status()).toBe(200);
  });
});

test.describe.serial('Mission package upload @api @crud @missions', () => {
  const name = uniqueId('e2e-mpkg');
  const creatorUid = 'e2e-mpkg-creator';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await client.delete(`/Marti/api/missions/${name}`, { creatorUid, deepDelete: true }).catch(() => {});
    await client.dispose();
  });

  test('a mission package adds its content to the mission', async ({ api }) => {
    expect((await api.put(`/Marti/api/missions/${name}`, undefined, { creatorUid, tool: 'public' })).status()).toBe(201);
    const res = await api.putRaw(
      `/Marti/api/missions/${name}/contents/missionpackage`,
      CiTrapReportApi.missionPackage(uniqueId('e2e-mpkg-report')),
      'application/zip',
      { creatorUid },
    );
    expect(res.status(), await res.text()).toBe(200);
    const changes = await body<{ type: string }[]>(res);
    expect(changes.every(c => c.type === 'ADD_CONTENT')).toBe(true);
  });

  test('DELETE the mission', async ({ api }) => {
    expect((await api.delete(`/Marti/api/missions/${name}`, { creatorUid, deepDelete: true })).status()).toBe(200);
  });
});

test.describe('Messaging configuration @api @config', () => {
  // Read only. The write takes the database user and password as part of the
  // document, so writing it back on a live deployment is not a safe round trip.
  test('the messaging configuration can be read', async ({ api }) => {
    const read = await api.get('/Marti/api/inputs/config');
    expect(read.status()).toBe(200);
    expect(await body<Record<string, unknown>>(read)).toHaveProperty('numDbConnections');
  });
});
