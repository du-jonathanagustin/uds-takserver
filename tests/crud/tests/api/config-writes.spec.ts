/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';

const body = async <T>(response: { json(): Promise<unknown> }): Promise<T> =>
  ((await response.json()) as { data: T }).data;

/**
 * The configuration writes that can lock or reconfigure a server: security,
 * federation and messaging. Each test reads the document and writes the same
 * document back, which proves the write path accepts what the read path gives
 * and changes nothing.
 *
 * Even an unchanged write makes the server rewrite its configuration and
 * restart listeners, so these run only where the server is disposable. The
 * standalone rig sets TAK_API_ALLOW_CONFIG_WRITES; a deployed package does not.
 */
test.describe('Configuration writes on a disposable server @api @config-writes', () => {
  test.skip(
    process.env.TAK_API_ALLOW_CONFIG_WRITES !== '1',
    'set TAK_API_ALLOW_CONFIG_WRITES=1 only for a server that can be thrown away',
  );

  for (const path of ['/Marti/api/security/config', '/Marti/api/federationconfig', '/Marti/api/inputs/config']) {
    test(`${path} accepts the document it returned`, async ({ api }) => {
      const read = await api.get(path);
      expect(read.status()).toBe(200);
      const document = await body<Record<string, unknown>>(read);
      expect(Object.keys(document).length).toBeGreaterThan(0);

      const written = await api.put(path, document);
      expect(written.status(), await written.text()).toBe(200);

      await expect.poll(async () => (await api.get(path)).status(), { timeout: 60_000 }).toBe(200);
      expect(await body(await api.get(path))).toEqual(document);
    });
  }

  test('the directory configuration accepts an empty document', async ({ api }) => {
    // No directory is configured, so there is nothing to round-trip. An empty
    // document is accepted and leaves every field empty.
    const written = await api.put('/Marti/api/authentication/config', {});
    expect(written.status(), await written.text()).toBe(200);
    expect(await body(written)).toBe('Successfully modified authentication config');
    const read = await body<Record<string, unknown>>(await api.get('/Marti/api/authentication/config'));
    expect(read.url ?? null).toBeNull();
    expect(read.serviceAccountDN ?? null).toBeNull();
  });

  test('the configuration still verifies after the writes', async ({ api }) => {
    await expect
      .poll(async () => {
        const res = await api.get('/Marti/api/security/verifyConfig');
        return res.status() === 200 ? await body(res) : res.status();
      }, { timeout: 60_000 })
      .toBe('true');
    expect(await body(await api.get('/Marti/api/federationconfig/verify'))).toBe(true);
  });
});
