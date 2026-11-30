/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { PluginDataApi } from '../../src/api/PluginDataApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Lifecycle journey for the Plugin Data API (OpenAPI tag "plugin-data-api",
 * resource "PluginData").
 *
 * WHAT THIS RESOURCE ACTUALLY IS (verified live on the running server, not
 * assumed): the /Marti/api/plugins/{name}/submit surface is NOT stored CRUD. The
 * server keeps no PluginData records of its own — each call is a one-shot message
 * forwarded to an out-of-process TAK plugin through the PluginManager process.
 * Consequences, every one observed against the live server (:8446) with NO plugin
 * loaded:
 *   - SUBMIT (PUT /submit) is fire-and-forget and always accepted -> 200 with a
 *     PluginInfo body whose `data` echoes "data submitted to <name>". This is the
 *     one step that completes end-to-end without a live plugin: the verifiable
 *     write half of the lifecycle, asserted as the green subset here (create +
 *     repeatable re-write).
 *   - REQUEST (GET), UPDATE (POST), DELETE and SUBMIT-WITH-RESULT are round-trips
 *     that need a plugin to answer. With no plugin and no running PluginManager
 *     they fail deterministically (probed repeatedly, stable): GET and
 *     submit/result -> 500, POST and DELETE -> 400. There is therefore no
 *     read-back, no list, and no verify-gone to assert — a real
 *     create->read->update->delete->gone cycle is impossible here WITHOUT an
 *     external dependency (a loaded plugin jar + the PluginManager process), which
 *     rule 6 places out of scope. Those steps are pinned to their observed failure
 *     contract so the whole tagged surface stays covered and the spec stays honest.
 *
 * Serial ordering plus a uniqueId plugin target keep the journey deterministic and
 * parallel-safe. Nothing is persisted server-side (messages go to a plugin that is
 * not there), so no orphan can leak; afterAll still issues a best-effort DELETE for
 * hygiene and swallows its (expected) failure so cleanup can never fail the run.
 */
test.describe.serial('PluginData lifecycle journey @api @crud @plugindata', () => {
  const pluginName = uniqueId('e2e-plugindata');
  const args = { source: 'e2e-crud-journey' };
  const payload = Buffer.from('e2e plugin payload').toString('base64');

  test.afterAll(async () => {
    // Best-effort cleanup. Nothing is persisted on a plugin-less server, and the
    // delete round-trip itself needs the PluginManager process, so this DELETE is
    // expected to fail (400) — swallow it so a cleanup error can never fail the run.
    const client = await ApiClient.createAuthenticated();
    await new PluginDataApi(client).remove(pluginName, args).catch(() => {});
    await client.dispose();
  });

  test('SUBMIT (create/write) is accepted with 200 and echoes the target plugin', async ({ api }) => {
    const res = await new PluginDataApi(api).submit(pluginName, payload, args);
    expect(res.status(), await res.text()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/json');
    const body = await res.json();
    expect(body.type).toBe('tak.server.plugins.PluginInfo');
    expect(body.version).toBe('3');
    expect(body.data).toBe(`data submitted to ${pluginName}`);
    // 32 hex characters on a standalone server. A clustered node appends a
    // UUID to them.
    expect(body.nodeId).toMatch(/^[0-9a-f]{32}([0-9a-f-]{36})?$/);
  });

  test('SUBMIT is repeatable — a second write to the same target is accepted again', async ({ api }) => {
    const res = await new PluginDataApi(api).submit(pluginName, payload, args);
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(body.data).toBe(`data submitted to ${pluginName}`);
  });

  test('REQUEST (read) needs a live plugin — 500 on a plugin-less server', async ({ api }) => {
    const res = await new PluginDataApi(api).request(pluginName, args);
    expect(res.status(), await res.text()).toBe(500);
    expect(await res.text()).toContain('error retrieving data from plugin');
  });

  test('UPDATE needs the PluginManager process — 400 when it is not running', async ({ api }) => {
    const res = await new PluginDataApi(api).update(pluginName, payload, args);
    expect(res.status(), await res.text()).toBe(400);
    const body = await res.json();
    expect(body.type).toBe('tak.server.plugins.PluginInfo');
    expect(body.data).toContain('error accesing PluginManager process');
  });

  test('DELETE needs the PluginManager process — 400 when it is not running', async ({ api }) => {
    const res = await new PluginDataApi(api).remove(pluginName, args);
    expect(res.status(), await res.text()).toBe(400);
    const body = await res.json();
    expect(body.data).toContain('error accesing PluginManager process');
  });

  test('SUBMIT-WITH-RESULT needs a plugin to answer — 500 when none returns a result', async ({ api }) => {
    const res = await new PluginDataApi(api).submitWithResult(pluginName, payload, args);
    expect(res.status(), await res.text()).toBe(500);
    expect(await res.text()).toContain('result from plugin was null');
  });
});
