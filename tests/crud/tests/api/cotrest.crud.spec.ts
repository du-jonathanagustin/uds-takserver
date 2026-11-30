/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { CotRestApi } from '../../src/api/CotRestApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * CoT query-surface journey for the `CotRest` resource (tags `cot-api` +
 * `cot-query-api`), run as an ordered lifecycle against the live server.
 *
 * This surface is intentionally read-only: it is the *query* face of TAK's
 * Cursor-on-Target situational-awareness store. None of its nine operations
 * create, update, or delete server state — CoT tracks are ingested by connected
 * TAK clients over streaming network inputs (TCP/UDP/TLS), which is an external
 * client-device dependency outside this REST tag (and the persisted-search
 * sub-feature, `GET /Marti/api` + `GET /Marti/api/cot/search/{id}`, is not
 * enabled on this deployment — it answers 500). So rather than a create→delete
 * cycle, the journey an operator actually performs here is *investigate a track*:
 * mint a UID that provably does not exist, read the server CoT clock, then drive
 * every query shape against that UID and confirm the server's honest "unknown
 * track / no results" behavior end to end.
 *
 * Because we only ever query our own unique UID (never assert global emptiness),
 * the spec is repeatable and race-free by construction, and it persists nothing
 * — so there is no orphan to clean up. Every status and body shape asserted below
 * was observed live before it was written. Serial so the narrative reads in order.
 */
test.describe.serial('CoT query surface journey @api @feature @cotrest', () => {
  // A track UID that cannot exist on the server: guarantees "unknown track"
  // responses regardless of any other data present, and makes reruns collide-free.
  const uid = uniqueId('e2e-cotrest');

  test.afterAll(async () => {
    // Read-only surface: the CoT query API exposes no create/update/delete, so
    // this journey leaves no resource behind. Best-effort dispose only; a cleanup
    // failure must never fail the run.
    const client = await ApiClient.createAuthenticated().catch(() => null);
    await client?.dispose().catch(() => {});
  });

  test('server reports the current CoT time as an epoch-millis number', async ({ api }) => {
    const res = await new CotRestApi(api).getServerDate();
    expect(res.status(), await res.text()).toBe(200);
    const value = await res.json();
    // Observed: a bare JSON number (epoch millis), e.g. 1784782693409 — not the
    // ISO date-time string the OpenAPI spec advertises.
    expect(typeof value).toBe('number');
    expect(value).toBeGreaterThan(0);
  });

  test('bulk UID query returns an empty <events> set for our unknown track', async ({ api }) => {
    const res = await new CotRestApi(api).queryByUids([uid]);
    expect(res.status(), await res.text()).toBe(200);
    expect(res.headers()['content-type']).toContain('xml');
    const body = await res.text();
    expect(body).toContain('<events>'); // observed: <?xml …?><events></events>
    expect(body).not.toContain(uid); // our track is genuinely absent
  });

  test('bulk UID query rejects an empty UID set with 400', async ({ api }) => {
    const res = await new CotRestApi(api).queryByUids([]);
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.status).toBe('BAD_REQUEST');
    expect(body.message).toContain('one or more UIDs');
  });

  test('bulk UID query GET twin requires a request body (400)', async ({ api }) => {
    const res = await new CotRestApi(api).queryByUidsGet();
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.status).toBe('BAD_REQUEST');
    expect(body.message).toBe('Invalid Request Body');
  });

  test('latest-XML lookup for our unknown UID is 404', async ({ api }) => {
    const res = await new CotRestApi(api).getLatestXml(uid);
    expect(res.status()).toBe(404);
  });

  test('historical-XML lookup for our unknown UID is 404', async ({ api }) => {
    const res = await new CotRestApi(api).getAllXml(uid, { secago: 3600 });
    expect(res.status()).toBe(404);
  });

  test('SA time/bbox query requires start & end (400 when omitted)', async ({ api }) => {
    const res = await new CotRestApi(api).getSaMissingParams();
    expect(res.status()).toBe(400);
  });

  test('SA time/bbox query accepts a valid window and reports a result', async ({ api }) => {
    // With required params present the endpoint runs the query: it answers 200
    // with an <events> XML set, or 404 "no results" when the window holds no SA
    // rows. We accept either so the assertion never depends on global emptiness;
    // what we prove is that the endpoint accepts the params and does not error.
    const res = await new CotRestApi(api).getSaByTimeAndBbox({
      start: '2026-07-23T00:00:00Z',
      end: '2026-07-23T23:59:59Z',
    });
    expect([200, 404]).toContain(res.status());
    if (res.status() === 200) {
      expect(res.headers()['content-type']).toContain('xml');
      expect(await res.text()).toContain('<events');
    }
  });

  test('matchUid search for our unique term reports NOT_FOUND (404)', async ({ api }) => {
    const res = await new CotRestApi(api).matchUid(uid);
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.status).toBe('NOT_FOUND');
    expect(body.message).toContain('no results');
  });

  test('persisted CoT search sub-feature is not enabled on this deployment', async ({ api }) => {
    // getAllSearches (GET /Marti/api) and getSearch (GET /Marti/api/cot/search/{id})
    // require the CoT-search persistence feature, which is off here: both answer
    // 500 "resource unavailable or not allowed". Documented so a future enablement
    // (which would flip these to 200) is a visible, intentional change.
    const cot = new CotRestApi(api);
    expect((await cot.listSearches()).status()).toBe(500);
    expect((await cot.getSearch(uid)).status()).toBe(500);
  });
});
