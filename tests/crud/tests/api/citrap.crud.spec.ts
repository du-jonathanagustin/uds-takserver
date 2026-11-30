/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { CiTrapReportApi } from '../../src/api/CiTrapReportApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for a CI-TRAP report, run as an ordered lifecycle: a
 * real report (packaged as a mission-package ZIP, the shape the server actually
 * accepts) is created, read back as a downloadable ZIP, found in the search
 * list, updated, deleted, and confirmed gone — the shape of an operator filing
 * and retiring a CI-TRAP report. Serial so each step builds on the last; the
 * unique id makes the journey repeatable and parallel-safe, and afterAll
 * guarantees no orphan is left behind even if a step fails.
 *
 * Every status code and body shape below was observed against the live server
 * (POST->201{id}, GET->200 zip, search->200 JSON array, PUT->200, DELETE->200,
 * GET-after-delete->404).
 */
test.describe.serial('CI-TRAP Report CRUD journey @api @crud @citrap', () => {
  const id = uniqueId('e2e-citrap');
  const clientUid = 'e2e-citrap-uid';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new CiTrapReportApi(client).remove(id, clientUid).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 201 with the report id', async ({ api }) => {
    const res = await new CiTrapReportApi(api).create(id, {
      clientUid,
      title: 'e2e citrap report',
      importance: 'low',
      eventScale: 'minor',
    });
    expect(res.status(), await res.text()).toBe(201);
    const body = await res.json();
    expect(body.id).toBe(id);
    // Server advertises the canonical resource location for the new report.
    expect(res.headers()['location']).toContain(`/Marti/api/citrap/${id}`);
  });

  test('READ returns the report as a ZIP mission package', async ({ api }) => {
    const res = await new CiTrapReportApi(api).getReport(id, clientUid);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-disposition']).toContain(`${id}.zip`);
    const buf = await res.body();
    // A real ZIP archive begins with the local-file-header magic "PK\x03\x04".
    expect(buf.length).toBeGreaterThan(0);
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
  });

  test('LIST (search) contains the created report with its fields', async ({ api }) => {
    const res = await new CiTrapReportApi(api).search();
    expect(res.status()).toBe(200);
    const reports = await res.json();
    expect(Array.isArray(reports)).toBe(true);
    const mine = reports.find((r: { id: string }) => r.id === id);
    expect(mine, `report ${id} should be in the search results`).toBeDefined();
    expect(mine.title).toBe('e2e citrap report');
    expect(mine.userCallsign).toBe('E2E');
    expect(mine.importance).toBe('low');
    expect(mine.eventScale).toBe('minor');
  });

  test('UPDATE persists new field values', async ({ api }) => {
    const citrap = new CiTrapReportApi(api);
    const put = await citrap.update(id, {
      clientUid,
      title: 'e2e citrap UPDATED',
      importance: 'high',
      eventScale: 'major',
    });
    expect(put.status()).toBe(200);

    const reports = await (await citrap.search()).json();
    const mine = reports.find((r: { id: string }) => r.id === id);
    expect(mine, `updated report ${id} should still be searchable`).toBeDefined();
    expect(mine.title).toBe('e2e citrap UPDATED');
    expect(mine.importance).toBe('high');
    expect(mine.eventScale).toBe('major');
  });

  test('DELETE removes the report', async ({ api }) => {
    const res = await new CiTrapReportApi(api).remove(id, clientUid);
    expect(res.status()).toBe(200);
  });

  test('READ after delete is 404 Not Found', async ({ api }) => {
    const res = await new CiTrapReportApi(api).getReport(id, clientUid);
    expect(res.status()).toBe(404);
  });
});
