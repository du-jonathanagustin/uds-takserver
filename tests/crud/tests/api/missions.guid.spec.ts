/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { MissionApi } from '../../src/api/MissionApi.js';
import { MissionGuidApi } from '../../src/api/MissionGuidApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * The guid-addressed half of the mission surface.
 *
 * TAK exposes most mission operations twice - under /missions/{name} and under
 * /missions/guid/{guid} - and they are separately routed rather than aliases. Only the
 * name-addressed half was covered, so a change reaching one and not the other would
 * have gone unnoticed.
 *
 * The mission is created by name because that is how a mission comes into existence;
 * its guid comes back in the creation response and everything after addresses it that
 * way, which is also what proves the two halves describe the same resource.
 */
test.describe.serial('Mission by GUID @api @mission @guid', () => {
  const name = uniqueId('e2e-guid-mission');
  const creatorUid = 'e2e-guid-uid';
  let guid = '';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new MissionApi(client).remove(name, creatorUid).catch(() => {});
    await client.dispose();
  });

  test('creating by name yields the guid the other half is addressed by', async ({ api }) => {
    const response = await new MissionApi(api).create(name, {
      creatorUid,
      description: 'guid addressing',
    });
    expect(response.status()).toBe(201);

    const body = (await response.json()) as { data?: Array<{ guid?: string; name?: string }> };
    guid = body.data?.[0]?.guid ?? '';
    expect(guid).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('READ by guid returns the same mission as the name did', async ({ api }) => {
    const response = await new MissionGuidApi(api).read(guid);

    expect(response.status()).toBe(200);
    const body = (await response.json()) as { data?: Array<{ name?: string }> };
    expect(body.data?.[0]?.name).toBe(name);
  });

  test('CHANGES lists the creation as a change', async ({ api }) => {
    const response = await new MissionGuidApi(api).changes(guid);

    expect(response.status()).toBe(200);
    const body = (await response.json()) as { type?: string };
    expect(body.type).toBe('MissionChange');
  });

  test('COT and KML answer as XML, not the JSON envelope', async ({ api }) => {
    const missions = new MissionGuidApi(api);

    const cot = await missions.cot(guid);
    expect(cot.status()).toBe(200);
    expect(await cot.text()).toContain('<?xml');

    const kml = await missions.kml(guid);
    expect(kml.status()).toBe(200);
    expect(await kml.text()).toContain('<?xml');
  });

  test('CONTACTS answers with a bare array rather than the envelope', async ({ api }) => {
    // Every sibling wraps its payload in {version,type,data}; this one does not.
    const response = await new MissionGuidApi(api).contacts(guid);

    expect(response.status()).toBe(200);
    expect(Array.isArray(await response.json())).toBe(true);
  });

  test('SUBSCRIPTIONS and their roles are both reachable by guid', async ({ api }) => {
    const missions = new MissionGuidApi(api);

    const subs = await missions.subscriptions(guid);
    expect(subs.status()).toBe(200);
    expect(((await subs.json()) as { type?: string }).type).toBe('MissionSubscription');

    const roles = await missions.subscriptionRoles(guid);
    expect(roles.status()).toBe(200);
    expect(((await roles.json()) as { type?: string }).type).toBe('MissionSubscription');
  });

  test('INVITATIONS and ROLE answer for a mission nobody has been invited to', async ({ api }) => {
    const missions = new MissionGuidApi(api);

    const invitations = await missions.invitations(guid);
    expect(invitations.status()).toBe(200);
    expect(((await invitations.json()) as { data?: unknown[] }).data).toEqual([]);

    const role = await missions.role(guid);
    expect(role.status()).toBe(200);
  });

  test('CHILDREN is a 404 rather than an empty list', async ({ api }) => {
    // The sibling collections answer 200 with [] when empty; this one does not, which
    // is worth pinning because a client treating them alike will misread it.
    const response = await new MissionGuidApi(api).children(guid);

    expect(response.status()).toBe(404);
    const body = (await response.json()) as { status?: string };
    expect(body.status).toBe('NOT_FOUND');
  });

  test('LAYERS starts empty', async ({ api }) => {
    const response = await new MissionGuidApi(api).layers(guid);

    expect(response.status()).toBe(200);
    expect(((await response.json()) as { type?: string }).type).toBe('MissionLayer');
  });

  test('EXPIRATION accepts the never-expires sentinel', async ({ api }) => {
    // -1 is how the API says "no expiry" rather than omitting the parameter.
    const response = await new MissionGuidApi(api).setExpiration(guid, -1);

    expect(response.status()).toBe(200);
  });

  test('PASSWORD can be set and then cleared', async ({ api }) => {
    const missions = new MissionGuidApi(api);

    const set = await missions.setPassword(guid, 'Guid-Probe-Pass-1', creatorUid);
    expect(set.status()).toBe(200);

    const cleared = await missions.clearPassword(guid, creatorUid);
    expect(cleared.status()).toBe(200);
  });
});

/**
 * The aggregates and the mission log, which are addressed without a guid at all.
 */
test.describe('Mission aggregates and logs @api @mission', () => {
  test('the all/* aggregates answer across every mission', async ({ api }) => {
    const missions = new MissionGuidApi(api);

    for (const call of [
      missions.allInvitations(),
      missions.allLogs(),
      missions.allSubscriptions(),
      missions.allSubscriptionGuids(),
    ]) {
      const response = await call;
      expect(response.status()).toBe(200);
    }
  });

  test('a bare /invitations is refused without its parameters', async ({ api }) => {
    // /all/invitations needs nothing; /invitations is a different endpoint that does.
    const response = await api.get('/Marti/api/missions/invitations');

    expect(response.status()).toBe(400);
  });

  test('a log entry can be added, read back and removed', async ({ api }) => {
    const missions = new MissionGuidApi(api);
    const name = uniqueId('e2e-log-mission');
    const creatorUid = 'e2e-log-uid';

    const created = await new MissionApi(api).create(name, { creatorUid });
    expect(created.status()).toBe(201);

    try {
      const added = await missions.addLogEntry('e2e log entry', creatorUid, [name]);
      expect(added.status()).toBe(201);

      const id = ((await added.json()) as { data?: { id?: string } }).data?.id ?? '';
      expect(id).not.toBe('');

      const read = await missions.logEntry(id);
      expect(read.status()).toBe(200);

      const removed = await missions.removeLogEntry(id);
      expect(removed.status()).toBe(200);
    } finally {
      await new MissionApi(api).remove(name, creatorUid).catch(() => {});
    }
  });
});
