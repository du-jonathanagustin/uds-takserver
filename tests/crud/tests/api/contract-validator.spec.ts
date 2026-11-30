/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '@playwright/test';
import { responseSchema, violations } from '../../src/contract.js';
import { operations, takVersion } from '../../src/openapi.js';

/**
 * Self-test for the contract checker. Runs OFFLINE — it validates the checker,
 * not the server — because a checker that cannot fail is worse than none, and
 * the previous hand-rolled one could not fail on most of the document.
 *
 * Each negative case below is a construct the previous validator ignored
 * outright, so each of these tests would have failed (reported zero violations)
 * before contract.ts moved to Ajv.
 */
test.describe('contract validator @api @contract', () => {
  test('every response schema in the document compiles', () => {
    const failures: string[] = [];
    for (const op of operations()) {
      const schema = responseSchema(op.path, op.method);
      if (!schema) continue;
      try {
        // Validating a throwaway value is what forces compilation.
        violations({}, schema);
      } catch (err) {
        failures.push(`${op.method.toUpperCase()} ${op.path}: ${(err as Error).message}`);
      }
    }
    expect(failures, `schemas that failed to compile for TAK ${takVersion}:\n${failures.join('\n')}`).toEqual([]);
  });

  test('accepts a conforming instance', () => {
    expect(violations({ type: 'MISSION_OWNER' }, { $ref: '#/components/schemas/MissionRole' })).toEqual([]);
  });

  test('catches an out-of-enum value', () => {
    // MissionRole.type is enum [MISSION_OWNER, MISSION_SUBSCRIBER, ...].
    const found = violations({ type: 'EMPEROR' }, { $ref: '#/components/schemas/MissionRole' });
    expect(found.join(' ')).toMatch(/\[enum\]/);
  });

  test('catches a bad element inside an array', () => {
    // SimpleUserGroupModel.groupList is string[]; the old checker stopped at
    // "is it an array?" and never looked inside.
    const found = violations(
      { groupList: ['ok', 42] },
      { $ref: '#/components/schemas/SimpleUserGroupModel' },
    );
    expect(found.join(' ')).toMatch(/groupList\/1/);
  });

  test('follows $refs three levels down and catches a violation there', () => {
    // Qos.deliveryRateLimiter -> DeliveryRateLimiter.rateLimitRule[] ->
    // RateLimitRule. The old checker deref'd ONE level, asked only "is it an
    // object?", and could not see inside at all — the single biggest class it
    // missed (220 nested property sites).
    //
    // An unknown property would NOT prove this: these schemas do not set
    // additionalProperties:false, so an invented key is legitimately allowed.
    // The violation has to be a real one on a real property.
    const found = violations(
      { deliveryRateLimiter: { rateLimitRule: ['not-an-object'] } },
      { $ref: '#/components/schemas/Qos' },
    );
    expect(found.join(' ')).toMatch(/deliveryRateLimiter\/rateLimitRule\/0/);
  });
});
