/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';

/**
 * Performance smoke: core read endpoints must answer within a latency budget.
 * Read-only, so repeatable. The budget is generous (the combined container runs
 * capped JVM heaps) and env-overridable via TAK_PERF_BUDGET_MS.
 */
const BUDGET_MS = Number(process.env.TAK_PERF_BUDGET_MS ?? 5000);

const ENDPOINTS = [
  '/Marti/api/version',
  '/Marti/api/clientEndPoints',
  '/Marti/api/groups/all',
  '/Marti/api/missions',
] as const;

test.describe('Performance smoke @api @perf', () => {
  for (const path of ENDPOINTS) {
    test(`GET ${path} responds within ${BUDGET_MS}ms`, async ({ api }) => {
      const startedAt = Date.now();
      const response = await api.get(path);
      const elapsedMs = Date.now() - startedAt;

      expect(response.ok()).toBeTruthy();
      expect(elapsedMs, `took ${elapsedMs}ms (budget ${BUDGET_MS}ms)`).toBeLessThan(BUDGET_MS);
    });
  }
});
