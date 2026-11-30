/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { randomUUID } from 'node:crypto';

/**
 * A collision-free identifier for test-created resources.
 *
 * Embedding a random UUID makes every spec run — and every parallel worker —
 * use distinct names. That gives two properties the suite depends on:
 *   - repeatable: a leftover from a crashed/interrupted run can never block the
 *     next run (names never collide, so we never trip over stale state), and
 *   - race-free: parallel specs sharing a resource namespace can't clobber each
 *     other, because they never pick the same name.
 *
 * Tests must still clean up after themselves (afterEach/afterAll); unique names
 * are the safety net, not a substitute for cleanup.
 */
export function uniqueId(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}
