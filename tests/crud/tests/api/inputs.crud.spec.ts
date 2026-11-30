/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { InputsApi, type Input } from '../../src/api/InputsApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD journey for an input definition — the ports TAK Server listens on, and
 * the most consequential configuration an operator changes at runtime. Section 9 of
 * the Configuration Guide documents five protocols and per-input filtergroups; this
 * exercises that surface against the live server rather than asserting on rendered
 * XML.
 *
 * Serial, because each step builds on the last, and afterAll removes the input even
 * if a step fails so a rerun starts clean.
 */
test.describe.serial('Input definition CRUD journey @api @crud @inputs', () => {
  // The server rejects anything outside [A-Za-z0-9] with 400 "Invalid input name.",
  // hyphens included, so the usual uniqueId shape has to be flattened.
  const name = uniqueId('e2einput').replace(/[^a-zA-Z0-9]/g, '');
  const port = 18700 + (Date.now() % 200);

  const definition: Input = {
    name,
    protocol: 'udp',
    port,
    // Connectionless protocols are rejected unless the auth type is ANONYMOUS.
    auth: 'ANONYMOUS',
    archive: true,
    anongroup: true,
    filtergroup: ['TEST1'],
  };

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    await new InputsApi(client).remove(name).catch(() => {});
    await client.dispose();
  });

  test('CREATE returns 200', async ({ api }) => {
    const response = await new InputsApi(api).create(definition);
    expect(response.status()).toBe(200);
  });

  test('READ returns the definition with its filtergroup', async ({ api }) => {
    const input = await new InputsApi(api).definition(name);
    expect(input, 'the input the previous step created').toBeDefined();
    expect(input?.protocol).toBe('udp');
    expect(input?.port).toBe(port);
    // Guide sections 9.4 and 15: traffic on this input is attributed to the group
    // rather than to the anonymous group.
    expect(input?.filtergroup).toEqual(['TEST1']);
  });

  test('LIST includes the input alongside the built-in stdssl', async ({ api }) => {
    const names = await new InputsApi(api).names();
    expect(names).toContain(name);
    expect(names, 'the shipped TLS input is still present').toContain('stdssl');
  });

  test('UPDATE addresses the input by name, not by the id LIST returns', async ({ api }) => {
    const inputs = new InputsApi(api);

    // The OpenAPI document calls the path parameter {id}, but the server resolves
    // it as a name: passing the metric id fails with "The specified connection
    // does not exist!". Pinning both halves keeps that contract visible.
    const listed = (await (await inputs.list()).json()) as {
      data: Array<{ id: string; input: Input }>;
    };
    const metricId = listed.data.find(entry => entry.input.name === name)?.id;
    expect(metricId, 'list exposes a metric id').toBeTruthy();

    const byId = await api.put(`/Marti/api/inputs/${metricId}`, { ...definition, archive: false });
    expect(byId.status(), 'the metric id is not a valid path parameter').toBe(400);

    const byName = await inputs.update(name, { ...definition, archive: false });
    expect(byName.status()).toBe(200);

    const updated = await inputs.definition(name);
    expect(updated?.archive, 'the update persisted').toBe(false);
  });

  test('CREATE rejects a connectionless input that is not ANONYMOUS', async ({ api }) => {
    // Recorded because the chart can express this combination while the server
    // refuses it, so the failure should be understood as a server constraint.
    const response = await new InputsApi(api).create({
      name: `${name}-x509`,
      protocol: 'udp',
      port: port + 1,
      auth: 'X_509',
    });
    expect(response.status()).toBe(400);
    const body = (await response.json()) as { messages?: string[] };
    expect(JSON.stringify(body.messages ?? [])).toMatch(/Anonymous/i);
  });

  test('CREATE rejects a name outside the allowed character set', async ({ api }) => {
    const response = await new InputsApi(api).create({
      name: `${name}-hyphen`,
      protocol: 'udp',
      port: port + 2,
      auth: 'ANONYMOUS',
    });
    expect(response.status()).toBe(400);
    const body = (await response.json()) as { messages?: string[] };
    expect(JSON.stringify(body.messages ?? [])).toMatch(/Invalid input name/i);
  });

  test('DELETE removes the input', async ({ api }) => {
    const response = await new InputsApi(api).remove(name);
    expect(response.status()).toBe(200);
  });

  test('the deleted input is gone from LIST', async ({ api }) => {
    const names = await new InputsApi(api).names();
    expect(names).not.toContain(name);
    expect(names, 'only the created input was removed').toContain('stdssl');
  });
});
