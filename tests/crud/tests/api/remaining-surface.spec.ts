/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { MissionApi } from '../../src/api/MissionApi.js';
import { uniqueId } from '../../src/unique.js';
import { missionRoutesPatched } from '../../src/patches.js';
import { config } from '../../src/config.js';

/**
 * The endpoints left over once the rest of the surface was covered: deletes whose
 * create side was already exercised, and three mission operations that had no test.
 *
 * Most are asserted against an identifier that does not exist, because that is the
 * branch a delete takes when it is called twice or against a stale id - and the four
 * of them disagree about what that means, which is the point of pinning it.
 */
test.describe('Remaining API surface @api', () => {
  test('deleting an unknown data feed predicate is refused', async ({ api }) => {
    const response = await api.delete('/Marti/api/datafeeds/predicate/e2e-absent-feed');

    expect(response.status()).toBe(400);
    expect(((await response.json()) as { status?: string }).status).toBe('BAD_REQUEST');
  });

  test('deleting an unknown device profile succeeds', async ({ api }) => {
    // Unlike its neighbours this one is idempotent: a profile that is not there is
    // treated as already deleted rather than as a bad request.
    const response = await api.delete('/Marti/api/device/profile/99999999');

    expect(response.status()).toBe(200);
  });

  test('deleting unknown federate details reports success', async ({ api }) => {
    // Answers 200 with data true even for a federate the server has never seen.
    const response = await api.delete('/Marti/api/federatedetails/e2e-absent-federate');

    expect(response.status()).toBe(200);
    expect(((await response.json()) as { data?: boolean }).data).toBe(true);
  });

  test('reading and deleting an unknown input are both refused', async ({ api }) => {
    // Both answer 400 rather than 404, and each names a different type in its body -
    // InputMetric for the read, Input for the delete.
    const read = await api.get('/Marti/api/inputs/e2e-absent-input');
    expect(read.status()).toBe(400);

    const removed = await api.delete('/Marti/api/inputs/e2e-absent-input');
    expect(removed.status()).toBe(400);
  });
});

/**
 * Mission relationships: the parent link, data feed attachment and map layers.
 */
test.describe.serial('Mission relationships @api @mission', () => {
  const parent = uniqueId('e2e-parent');
  const child = uniqueId('e2e-child');
  const creatorUid = 'e2e-relationship-uid';
  let childGuid = '';

  test.beforeAll(async () => {
    const { ApiClient } = await import('../../src/api/ApiClient.js');
    const client = await ApiClient.createAuthenticated();
    const missions = new MissionApi(client);
    await missions.create(parent, { creatorUid });
    await missions.create(child, { creatorUid });
    const read = await missions.get(child);
    childGuid = ((await read.json()) as { data?: Array<{ guid?: string }> }).data?.[0]?.guid ?? '';
    await client.dispose();
  });

  test.afterAll(async () => {
    const { ApiClient } = await import('../../src/api/ApiClient.js');
    const client = await ApiClient.createAuthenticated();
    const missions = new MissionApi(client);
    await missions.remove(child, creatorUid).catch(() => {});
    await missions.remove(parent, creatorUid).catch(() => {});
    await client.dispose();
  });

  test('a mission can be given a parent and then detached from it', async ({ api }) => {
    const attach = await api.put(
      `/Marti/api/missions/${child}/parent/${parent}`,
      undefined,
      { creatorUid },
    );
    expect(attach.status()).toBe(200);

    const detach = await api.delete(`/Marti/api/missions/${child}/parent`, { creatorUid });
    expect(detach.status()).toBe(200);
  });

  test('attaching an unknown data feed is a 404', async ({ api }) => {
    const response = await api.post(
      `/Marti/api/missions/${childGuid}/feed`,
      undefined,
      { creatorUid, dataFeedUid: 'e2e-absent-feed' },
    );

    expect(response.status()).toBe(404);
  });

  test('removing an unknown map layer is a 404', async ({ api }) => {
    const response = await api.delete(
      `/Marti/api/missions/${childGuid}/maplayers/e2e-absent-uid`,
      { creatorUid },
    );

    expect(response.status()).toBe(404);
  });

  test('reordering a mission layer works only with the route patch: upstream maps the route twice', async ({ api }) => {
    // Two controller methods claim the same path - setLayerPositionByGuid and its
    // name-addressed twin - so Spring refuses to dispatch and every call is a 500:
    //
    //   IllegalStateException: Ambiguous handler methods mapped for
    //   '/Marti/api/missions/guid/{guid}/layers/{uid}/position'
    //
    // The OpenAPI document shows the collision directly, declaring the same route
    // twice under {missionGuid} and {missionName}. Asserted as the defect it is so
    // that fixing it upstream shows up here rather than passing quietly.
    const create = await api.put(
      `/Marti/api/missions/guid/${childGuid}/layers`,
      undefined,
      { creatorUid, name: 'e2e-layer', type: 'GROUP', uid: 'e2e-layer-uid' },
    );
    expect(create.status()).toBe(200);

    const reorder = await api.put(
      `/Marti/api/missions/guid/${childGuid}/layers/e2e-layer-uid/position`,
      undefined,
      { creatorUid },
    );
    // The image's mission-route-paths.patch separates the two handlers.
    expect(reorder.status()).toBe(missionRoutesPatched ? 200 : 500);
  });
});

/**
 * The OAuth login endpoints. All three answer on a server with no identity provider
 * configured, which is what makes them testable here - and they disagree about how to
 * say so, which is worth pinning.
 */
test.describe('OAuth login endpoints @api @auth', () => {
  test.skip(config.mode === 'certificate', 'this deployment has an identity provider configured');

  test('the discovery document is served with empty endpoints when no identity provider is configured', async ({ api }) => {
    const response = await api.get('/login/.well-known/openid-configuration');

    // 5.7-RELEASE-14 answers 200 with a document whose endpoints are null, so a
    // client cannot tell from the status alone that OAuth is absent.
    expect(response.status()).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.authorization_endpoint ?? null).toBeNull();
  });

  test('the auth endpoint fails rather than redirecting when nothing is configured', async ({
    api,
  }) => {
    const response = await api.get('/login/auth');

    expect(response.status()).toBe(500);
  });

  test('the auth server endpoint reports absence as a 404', async ({ api }) => {
    // Its neighbour answers 500 for the same underlying condition; the two are not
    // consistent with each other.
    const response = await api.get('/login/authserver');

    expect(response.status()).toBe(404);
  });
});
