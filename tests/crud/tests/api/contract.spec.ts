/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { responseSchema, violations } from '../../src/contract.js';

/**
 * Contract tests: live responses must conform to the response schemas in the
 * recovered OpenAPI document. Read-only, so inherently repeatable.
 */
const ENDPOINTS = [
  '/Marti/api/clientEndPoints',
  '/Marti/api/version/config',
  '/Marti/api/groups/all',
  '/Marti/api/missions',
] as const;

test.describe('API response contract @api @contract', () => {
  for (const path of ENDPOINTS) {
    test(`GET ${path} conforms to its OpenAPI schema`, async ({ api }) => {
      const response = await api.get(path);
      expect(response.ok(), `GET ${path} should be 2xx`).toBeTruthy();

      const schema = responseSchema(path, 'get');
      expect(schema, `no response schema in the spec for GET ${path}`).toBeDefined();

      expect(violations(await response.json(), schema)).toEqual([]);
    });
  }
});
