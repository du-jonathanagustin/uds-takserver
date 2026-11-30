/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { IconsetApi } from '../../src/api/IconsetApi.js';
import { uniqueId } from '../../src/unique.js';
import { buildZip } from '../../src/zip.js';

/**
 * Iconset upload. An iconset is a zip carrying an `iconset.xml` manifest alongside
 * its images, and the endpoint wants a multipart body even though the OpenAPI
 * document declares `application/json`.
 *
 * The zip is built in-process rather than committed as a fixture, so the manifest
 * and the image it references cannot drift apart.
 */
function buildIconset(uid: string): Buffer {
  const manifest =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<iconset name="${uid}" uid="${uid}" version="1" defaultFriendly="dot.png" ` +
    `defaultHostile="dot.png" defaultNeutral="dot.png" defaultUnknown="dot.png">\n` +
    `  <icon name="dot.png" type2525b="a-u-G"/>\n` +
    `</iconset>\n`;
  // Smallest valid PNG: a single transparent pixel.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );
  return buildZip([
    { name: 'iconset.xml', content: Buffer.from(manifest, 'utf8') },
    { name: 'dot.png', content: png },
  ]);
}

test.describe('Iconset upload @api @crud @iconset', () => {
  test('UPLOAD accepts a zipped iconset', async ({ api }) => {
    const uid = uniqueId('e2eiconset').replace(/[^A-Za-z0-9]/g, '');
    const response = await new IconsetApi(api).upload(`${uid}.zip`, buildIconset(uid));

    expect(response.status()).toBe(200);
    const body = (await response.json()) as { data?: string };
    expect(body.data).toMatch(/successfully uploaded/i);
  });

  test('a JSON body is refused, despite what the specification declares', async ({ api }) => {
    // Recorded because the OpenAPI document says application/json while the schema is
    // {file: binary}: following the declared content type yields a 500 HTML page.
    const response = await api.post('/Marti/api/iconset', { file: 'not-a-zip' });
    expect(response.status()).toBe(500);
  });
});
