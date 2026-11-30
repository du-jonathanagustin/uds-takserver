/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { SubmissionApi } from '../../src/api/SubmissionApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for a Submission (a TAK data-ingest Input), run as an
 * ordered lifecycle: a real input is registered on the server, read back, listed,
 * modified, deleted, and confirmed gone — the shape of an operator managing a data
 * input. Serial so each step builds on the last; the unique name/port make the
 * journey repeatable and parallel-safe, and afterAll guarantees no orphan input is
 * left behind even if a step throws mid-journey.
 *
 * Naming note: the live server rejects hyphens in an input name ("Invalid input
 * name."), so the collision-free uniqueId is sanitized to underscores — its UUID
 * entropy, the property repeatability relies on, is preserved. The listener port
 * is derived from the same entropy so repeat/parallel runs never contend for a port.
 *
 * All status codes and body shapes below were observed against the live server:
 *   CREATE 200 (data.name), READ 200 (data.input.*), LIST 200 (data[].input.name),
 *   UPDATE 200 (data.displayMessage "Connection updated successfully."),
 *   DELETE 200, READ-after-delete 200 with an absent `data` field.
 */
test.describe.serial('Submission CRUD journey @api @crud @submission', () => {
  const rawId = uniqueId('e2e-submission');
  const name = rawId.replace(/-/g, '_');
  const port = 20000 + (parseInt(rawId.slice(-8), 16) % 9000);
  const protocol = 'tcp';

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new SubmissionApi(client).remove(name).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 200 with the persisted input', async ({ api }) => {
    const res = await new SubmissionApi(api).create({ name, protocol, port, archive: true });
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(body.messages ?? []).toEqual([]);
    expect(body.data.name).toBe(name);
    expect(body.data.protocol).toBe(protocol);
    expect(body.data.port).toBe(port);
  });

  test('READ returns the created input', async ({ api }) => {
    const res = await new SubmissionApi(api).get(name);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.input.name).toBe(name);
    expect(body.data.input.protocol).toBe(protocol);
    expect(body.data.input.port).toBe(port);
    expect(body.data.input.archive).toBe(true);
    expect(body.data.id).toBeTruthy();
  });

  test('LIST includes the input', async ({ api }) => {
    const res = await new SubmissionApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.map((m: { input: { name: string } }) => m.input.name)).toContain(name);
  });

  test('UPDATE persists the archive toggle', async ({ api }) => {
    const submissions = new SubmissionApi(api);
    const put = await submissions.update(name, { name, protocol, port, archive: false });
    expect(put.status(), await put.text()).toBe(200);
    const putBody = await put.json();
    expect(putBody.data.displayMessage).toBe('Connection updated successfully.');
    expect(putBody.data.httpStatusCode).toBe(200);
    const body = await (await submissions.get(name)).json();
    expect(body.data.input.archive).toBe(false);
  });

  test('DELETE removes the input', async ({ api }) => {
    const res = await new SubmissionApi(api).remove(name);
    expect(res.status()).toBe(200);
  });

  test('READ after delete reports the input gone', async ({ api }) => {
    const res = await new SubmissionApi(api).get(name);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data).toBeUndefined();
  });

  test('LIST no longer includes the input', async ({ api }) => {
    const res = await new SubmissionApi(api).list();
    const body = await res.json();
    expect(body.data.map((m: { input: { name: string } }) => m.input.name)).not.toContain(name);
  });
});
