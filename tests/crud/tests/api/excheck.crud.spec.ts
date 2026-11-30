/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { ExCheckApi } from '../../src/api/ExCheckApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for an ExCheck checklist (the "ex-check-api" surface),
 * run as an ordered lifecycle: an operator creates a collaborative checklist,
 * reads it back, sees it in the active list, updates it by adding a task,
 * deletes it, and confirms it is gone. Serial so each step builds on the last;
 * the unique uid makes the journey repeatable and parallel-safe, and afterAll
 * guarantees no orphan is left behind even if a step fails.
 *
 * Every status code and body shape asserted here was observed live: create ->
 * 200 with the uid echoed back, read/list/task -> application/xml, add-task ->
 * 201, delete -> 200, and read-after-delete -> 404 {"status":"NOT_FOUND"}. The
 * checklist body is ExCheck's <checklist> XML (the spec types it as a bare
 * string), so assertions match the real XML the server returns.
 */
test.describe.serial('ExCheck checklist CRUD journey @api @crud @excheck', () => {
  const uid = uniqueId('e2e-excheck');
  const taskUid = uniqueId('e2e-excheck-task');
  const clientUid = 'e2e-journey-uid';
  const description = 'e2e excheck journey';
  const taskValue = 'e2e journey task value';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new ExCheckApi(client).remove(uid, clientUid).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 200 and echoes the checklist uid', async ({ api }) => {
    const res = await new ExCheckApi(api).create(uid, { clientUid, description });
    expect(res.status(), await res.text()).toBe(200);
    expect((await res.text()).trim()).toBe(uid);
  });

  test('READ returns the created checklist', async ({ api }) => {
    const res = await new ExCheckApi(api).get(uid, clientUid);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/xml');
    const xml = await res.text();
    expect(xml).toContain(`<uid>${uid}</uid>`);
    expect(xml).toContain(`<name>${uid}</name>`);
    expect(xml).toContain(`<description>${description}</description>`);
  });

  test('LIST (active) includes the checklist', async ({ api }) => {
    const res = await new ExCheckApi(api).listActive(clientUid);
    expect(res.status()).toBe(200);
    const xml = await res.text();
    expect(xml).toContain(`<uid>${uid}</uid>`);
  });

  test('UPDATE adds a task and the read-back reflects it', async ({ api }) => {
    const excheck = new ExCheckApi(api);
    const put = await excheck.addTask(uid, taskUid, { clientUid, value: taskValue });
    expect(put.status(), await put.text()).toBe(201);

    const xml = await (await excheck.get(uid, clientUid)).text();
    expect(xml).toContain(`<uid>${taskUid}</uid>`);
    expect(xml).toContain(`<value>${taskValue}</value>`);
  });

  test('DELETE removes the checklist', async ({ api }) => {
    const res = await new ExCheckApi(api).remove(uid, clientUid);
    expect(res.status()).toBe(200);
  });

  test('READ after delete is 404 Not Found', async ({ api }) => {
    const res = await new ExCheckApi(api).get(uid, clientUid);
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.status).toBe('NOT_FOUND');
  });

  test('LIST (active) no longer includes the deleted checklist', async ({ api }) => {
    const res = await new ExCheckApi(api).listActive(clientUid);
    expect(res.status()).toBe(200);
    expect(await res.text()).not.toContain(`<uid>${uid}</uid>`);
  });
});
