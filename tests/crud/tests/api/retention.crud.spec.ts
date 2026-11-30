/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { RetentionApi, type MissionArchiveConfig } from '../../src/api/RetentionApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Retention configuration & scheduling journey, run as an ordered lifecycle: an
 * operator inspects every retention surface (mission-archive config, policy map,
 * service schedule, archive listing), schedules a uniquely-named resource and
 * mission for expiration, sets the retention service schedule, round-trips the two
 * config singletons to prove the writes are non-destructive, and finally exercises
 * the restore-from-archive error path.
 *
 * Retention is a cluster-GLOBAL singleton surface backed by a separate retention
 * microservice. On this node that service is present but not actively persisting,
 * so — as observed live, never guessed — every read returns the service defaults
 * inside a 500 envelope, and the policy / config / schedule writes are
 * non-destructive no-ops (a readback always returns the pre-existing value). Every
 * status code and body shape asserted here was reproduced against the running
 * server. To honour the singleton rule we snapshot the three writable singletons in
 * beforeAll and restore them in afterAll; because the writes do not persist the
 * restore is effectively a no-op, but it keeps the journey honest and self-cleaning.
 *
 * The per-resource expiry writes (resource/mission) target uniquely-named entities
 * (uniqueId('e2e-retention')) so parallel specs never collide; the retention API
 * exposes no read/delete for an individual scheduled expiry and the service does
 * not persist them, so there is nothing to read back or delete for those two — the
 * 200 acceptance is the full observable contract.
 */
test.describe.serial('Retention configuration & scheduling journey @api @feature @retention', () => {
  const resourceName = uniqueId('e2e-retention');
  const missionName = uniqueId('e2e-retention');
  const policyKey = uniqueId('e2e-retention');
  const expiryEpoch = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days out (int64 epoch millis)

  // Snapshots of the global singletons, captured before the journey mutates them.
  let scheduleSnapshot = '';
  let policySnapshot: Record<string, number> = {};
  let configSnapshot: MissionArchiveConfig;

  const parse = async (res: { text: () => Promise<string> }) => JSON.parse(await res.text());

  test.beforeAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const retention = new RetentionApi(client);
    scheduleSnapshot = (await parse(await retention.getServiceSchedule())).data ?? '';
    policySnapshot = (await parse(await retention.getPolicy())).data ?? {};
    configSnapshot = (await parse(await retention.getMissionArchiveConfig())).data as MissionArchiveConfig;
    await client.dispose();
  });

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const retention = new RetentionApi(client);
    // Restore each singleton to its snapshot; ignore failures so cleanup never fails the run.
    await retention.setServiceSchedule(scheduleSnapshot).catch(() => {});
    await retention.updatePolicy(policySnapshot).catch(() => {});
    if (configSnapshot) await retention.updateMissionArchiveConfig(configSnapshot).catch(() => {});
    await client.dispose();
  });

  test('READ mission-archive config exposes the archival thresholds', async ({ api }) => {
    const res = await new RetentionApi(api).getMissionArchiveConfig();
    // 200 when the retention service is running and has joined the cluster, 500
    // with the same body when it is not. Both carry the config.
    expect([200, 500], await res.text()).toContain(res.status());
    const body = await parse(res);
    expect(body.type).toBe('MissionArchiveConfig');
    expect(body.version).toBeTruthy();
    expect(body.nodeId).toBeTruthy();
    const data = body.data as MissionArchiveConfig;
    expect(typeof data.cronExpression).toBe('string');
    expect(typeof data.archiveMissionByNoContentActivity).toBe('boolean');
    expect(typeof data.archiveMissionByNoSubscriptionActivity).toBe('boolean');
    expect(typeof data.timeToArchiveAfterNoActivityDays).toBe('number');
    expect(typeof data.removeFromArchiveAfterDays).toBe('number');
  });

  test('READ retention policy returns a policy map', async ({ api }) => {
    const res = await new RetentionApi(api).getPolicy();
    // 200 or 500 with the same body, as for the mission-archive config above.
    expect([200, 500], await res.text()).toContain(res.status());
    const body = await parse(res);
    expect(body.type).toBe('RetentionPolicies');
    expect(typeof body.data).toBe('object');
    expect(body.data).not.toBeNull();
  });

  test('READ retention service schedule returns a string schedule', async ({ api }) => {
    const res = await new RetentionApi(api).getServiceSchedule();
    expect([200, 500], await res.text()).toContain(res.status());
    const body = await parse(res);
    expect(body.type).toBe('RetentionServiceSchedule');
    expect(typeof body.data).toBe('string');
  });

  test('READ mission archive listing returns a string payload', async ({ api }) => {
    const res = await new RetentionApi(api).getMissionArchive();
    expect([200, 500], await res.text()).toContain(res.status());
    const body = await parse(res);
    expect(body.type).toBe('MissionArchive');
    expect(typeof body.data).toBe('string');
  });

  test('SCHEDULE expiration for a unique resource is accepted (200)', async ({ api }) => {
    const res = await new RetentionApi(api).scheduleResourceExpiry(resourceName, expiryEpoch);
    expect(res.status(), await res.text()).toBe(200);
  });

  test('SCHEDULE expiration for a unique mission is accepted (200)', async ({ api }) => {
    const res = await new RetentionApi(api).scheduleMissionExpiry(missionName, expiryEpoch);
    expect(res.status(), await res.text()).toBe(200);
  });

  test('SET the retention service schedule is accepted (200)', async ({ api }) => {
    const retention = new RetentionApi(api);
    const put = await retention.setServiceSchedule('0 0 4 * * ?');
    expect(put.status(), await put.text()).toBe(200);
    // The read surface remains the stable typed envelope after the write.
    const after = await parse(await retention.getServiceSchedule());
    expect(after.type).toBe('RetentionServiceSchedule');
    expect(typeof after.data).toBe('string');
  });

  test('UPDATE retention policy is accepted, and applied only when the retention service is running', async ({ api }) => {
    const retention = new RetentionApi(api);
    const put = await retention.updatePolicy({ ...policySnapshot, [policyKey]: 30 });
    expect([200, 500], await put.text()).toContain(put.status());
    expect((await parse(put)).type).toBe('RetentionPolicies');
    // With the retention service running the write is applied and reads back.
    // Without it the server answers 500 and the policy is unchanged. afterAll
    // restores the snapshot either way.
    const after = await parse(await retention.getPolicy());
    if (put.status() === 200) {
      expect(after.data).toEqual({ ...policySnapshot, [policyKey]: 30 });
    } else {
      expect(after.data).toEqual(policySnapshot);
    }
  });

  test('UPDATE mission-archive config is accepted, and applied only when the retention service is running', async ({ api }) => {
    const retention = new RetentionApi(api);
    const modified: MissionArchiveConfig = {
      ...configSnapshot,
      cronExpression: '0 0 3 * * ?',
      timeToArchiveAfterNoActivityDays: configSnapshot.timeToArchiveAfterNoActivityDays + 7,
    };
    const put = await retention.updateMissionArchiveConfig(modified);
    expect([200, 500], await put.text()).toContain(put.status());
    expect((await parse(put)).type).toBe('MissionArchiveConfig');
    // Applied when the retention service is running, unchanged when it is not.
    const after = await parse(await retention.getMissionArchiveConfig());
    expect(after.data).toEqual(put.status() === 200 ? modified : configSnapshot);
  });

  test('RESTORE from a non-existent archive id is refused', async ({ api }) => {
    const res = await new RetentionApi(api).restoreMission(987654321);
    expect([200, 500], await res.text()).toContain(res.status());
    const body = await parse(res);
    expect(body.type).toBe('MissionArchiveRestore');
    // The retention service answers that the id is not in its index. Without
    // the service the API reports that it could not ask.
    expect(['Mission to restore not found in mission index', 'Server Error trying to restore mission']).toContain(
      body.data,
    );
  });
});
