/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { SubscriptionApi } from '../../src/api/SubscriptionApi.js';
import { uniqueId } from '../../src/unique.js';

/** Subset of the SubscriptionInfo shape the server returns that this journey asserts on. */
interface SubInfo {
  callsign: string;
  clientUid: string;
  subscriptionUid: string;
  port: string;
  ipAddress: string;
}

/**
 * Full CRUD user journey for a static Subscription, run as an ordered lifecycle:
 * a real static subscription is defined on the server, read back from the list,
 * upserted with a new port, deleted, and confirmed gone — the shape of an
 * operator managing a persistent server-side feed. Serial so each step builds on
 * the last; the unique uid makes the journey repeatable and parallel-safe, and
 * afterAll guarantees no orphan is left behind even if a step fails.
 *
 * The static-subscription definition is keyed by `subscriptionUid` in the list.
 * Creating one also spawns a transient runtime connection (`Anonymous_<uid>`,
 * whose own `subscriptionUid` is ""); that side-effect is not API-deletable and
 * is reaped by the server, so every assertion filters strictly on
 * `subscriptionUid === uid` to isolate the resource this test owns.
 */
test.describe.serial('Subscription CRUD journey @api @crud @subscription', () => {
  const uid = uniqueId('e2e-subscription');
  const subaddr = '239.10.20.30';
  const createPort = '6789';
  const updatePort = '7000';

  // The API pod hands a subscription to the messaging pods through the
  // cluster. Five seconds was enough on a standalone server and not on the
  // deployed package, where the first read of a new subscription timed out.
  // In cluster mode the list is read from a cache filled every
  // cluster@metricsIntervalSeconds, 60 by default; see clusterMode.
  const PROPAGATION = { timeout: 90_000, intervals: [200, 400, 800, 1600, 3200] };
  test.describe.configure({ timeout: 150_000 });

  /** All entries in the live list whose subscriptionUid matches this test's uid. */
  const findMine = async (api: ApiClient): Promise<SubInfo | undefined> => {
    const res = await new SubscriptionApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    return (body.data as SubInfo[]).find((s) => s.subscriptionUid === uid);
  };

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const subs = new SubscriptionApi(client);
    // Remove the static definition; also best-effort the transient runtime
    // connection. Both are wrapped so a cleanup failure never fails the run.
    await subs.remove(uid).catch(() => {});
    await subs.remove(`Anonymous_${uid}`).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 201 with the new subscription', async ({ api }) => {
    const res = await new SubscriptionApi(api).add(uid, { subaddr, subport: createPort });
    expect(res.status(), await res.text()).toBe(201);
    const body = await res.json();
    expect(body.type).toBe('SubscriptionInfo');
    expect(body.data.subscriptionUid).toBe(uid);
    expect(body.data.clientUid).toBe(uid);
    expect(body.data.port).toBe(createPort);
  });

  test('READ: LIST contains the created subscription', async ({ api }) => {
    // Guard against any propagation delay in the distributed subscription cache.
    await expect
      .poll(async () => (await findMine(api)) !== undefined, PROPAGATION)
      .toBe(true);
    const mine = await findMine(api);
    expect(mine).toBeDefined();
    expect(mine!.callsign).toBe(uid);
    expect(mine!.port).toBe(createPort);
  });

  test('UPDATE: re-add upserts the subscription with a new port', async ({ api }) => {
    const put = await new SubscriptionApi(api).add(uid, { subaddr, subport: updatePort });
    expect(put.status(), await put.text()).toBe(201);
    await expect
      .poll(async () => (await findMine(api))?.port, PROPAGATION)
      .toBe(updatePort);
  });

  test('DELETE removes the subscription', async ({ api }) => {
    const res = await new SubscriptionApi(api).remove(uid);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data).toContain(uid); // "Successfully deleted subscription with uid: <uid>"
  });

  test('READ after delete: gone from list, and delete again is 400', async ({ api }) => {
    await expect
      .poll(async () => (await findMine(api)) === undefined, PROPAGATION)
      .toBe(true);
    expect(await findMine(api)).toBeUndefined();

    // Deleting a subscription that no longer exists is a client error.
    const again = await new SubscriptionApi(api).remove(uid);
    expect(again.status()).toBe(400);
    const body = await again.json();
    expect(body.data).toContain(uid); // "Could not delete subscription with uid: <uid>"
  });
});
