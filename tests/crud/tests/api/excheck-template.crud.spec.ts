/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { ExCheckApi } from '../../src/api/ExCheckApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * A checklist template's life, and the checklist started from it: the template
 * is uploaded, given a task, started as a running checklist, attached to a
 * mission, stopped, and removed.
 *
 * The checklist journey creates a checklist directly. This one goes through
 * the template, which is how a client normally gets one.
 */
const xml = (body: string) => Buffer.from(body);

test.describe.serial('ExCheck template journey @api @crud @excheck', () => {
  const templateUid = uniqueId('e2e-tpl');
  const clientUid = 'e2e-tpl-client';
  const missionName = uniqueId('e2e-tpl-mission');
  const templates = '/Marti/api/excheck/template';
  const checklists = '/Marti/api/excheck/checklist';
  let checklistUid = '';
  let checklistTask = '';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    if (checklistUid) await client.delete(`${checklists}/${checklistUid}`, { clientUid }).catch(() => {});
    await client.delete(`${templates}/${templateUid}`, { clientUid }).catch(() => {});
    await client.delete(`/Marti/api/missions/${missionName}`, { creatorUid: clientUid, deepDelete: true }).catch(() => {});
    await client.dispose();
  });

  test('CREATE the template from checklist XML', async ({ api }) => {
    const res = await api.postRaw(
      templates,
      xml(ExCheckApi.checklistXml(templateUid, { clientUid, name: templateUid })),
      'application/xml',
      { clientUid },
    );
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.text()).toBe(templateUid);
  });

  test('READ returns the template', async ({ api }) => {
    const res = await api.get(`${templates}/${templateUid}`, { clientUid });
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain(`<uid>${templateUid}</uid>`);
  });

  test('ADD a task to the template and read it back', async ({ api }) => {
    const added = await api.putRaw(
      `${templates}/${templateUid}/task/e2e-task`,
      xml(ExCheckApi.taskXml('e2e-task', { clientUid, value: 'check the radio' })),
      'application/xml',
      { clientUid },
    );
    expect(added.status(), await added.text()).toBe(201);
    const read = await api.get(`${templates}/${templateUid}/task/e2e-task`, { clientUid });
    expect(read.status()).toBe(200);
    expect(await read.text()).toContain('<value>check the radio</value>');
  });

  test('START a checklist from the template; it carries the task under a new uid', async ({ api }) => {
    const res = await api.post(`/Marti/api/excheck/${templateUid}/start`, undefined, {
      clientUid,
      callsign: 'e2e',
      name: `${templateUid}-run`,
      description: 'started by the API suite',
      startTime: new Date().toISOString(),
    });
    expect(res.status(), await res.text()).toBe(200);
    const started = await res.text();
    checklistUid = /<checklistDetails>[\s\S]*?<uid>([^<]+)<\/uid>/.exec(started)![1];
    expect(checklistUid).not.toBe(templateUid);
    expect(started).toContain('<value>check the radio</value>');
    checklistTask = /<checklistTask>[\s\S]*?<uid>([^<]+)<\/uid>/.exec(started)![1];
    expect(checklistTask).not.toBe('e2e-task');
  });

  test('STATUS shows no task done yet', async ({ api }) => {
    const res = await api.get(`${checklists}/${checklistUid}/status`, { clientUid });
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain('Progress : 0/1');
  });

  test('ATTACH the checklist to a mission and detach it', async ({ api }) => {
    expect((await api.put(`/Marti/api/missions/${missionName}`, undefined, { creatorUid: clientUid, tool: 'public' })).status()).toBe(201);
    expect((await api.put(`${checklists}/${checklistUid}/mission/${missionName}`, undefined, { clientUid })).status()).toBe(200);
    expect((await api.delete(`${checklists}/${checklistUid}/mission/${missionName}`, { clientUid })).status()).toBe(200);
  });

  test('REMOVE the task from the running checklist', async ({ api }) => {
    const missing = await api.delete(`${checklists}/${checklistUid}/task/e2e-task`, { clientUid });
    expect(missing.status(), 'the template task uid is not the checklist task uid').toBe(404);
    expect((await api.get(`${checklists}/${checklistUid}/task/${checklistTask}`, { clientUid })).status()).toBe(200);
    expect((await api.delete(`${checklists}/${checklistUid}/task/${checklistTask}`, { clientUid })).status()).toBe(200);
    expect((await api.get(`${checklists}/${checklistUid}/task/${checklistTask}`, { clientUid })).status()).toBe(404);
  });

  test('STOP the checklist', async ({ api }) => {
    expect((await api.post(`/Marti/api/excheck/${checklistUid}/stop`, undefined, { clientUid })).status()).toBe(200);
  });

  test('DELETE the template task, then the template', async ({ api }) => {
    expect((await api.delete(`${templates}/${templateUid}/task/e2e-task`, { clientUid })).status()).toBe(200);
    // A task that is gone answers 500 from the template route, where the checklist route answers 404.
    expect((await api.get(`${templates}/${templateUid}/task/e2e-task`, { clientUid })).status()).toBe(500);
    expect((await api.delete(`${templates}/${templateUid}`, { clientUid })).status()).toBe(200);
  });
});
