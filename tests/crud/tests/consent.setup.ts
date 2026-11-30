/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test as setup } from '@playwright/test';
import { config } from '../src/config.js';

/**
 * The API project depends on this. The journeys create and delete records and
 * edit server-wide settings, so they run only when the caller has said the
 * target may be written to. Without that, this fails and Playwright skips
 * every test that depends on it.
 */
setup('the caller allowed writes to this server', () => {
  if (process.env.RUN_TAK_API_MUTATION_E2E !== '1') {
    throw new Error(
      `The API suite writes to the server it runs against (${config.baseURL}).\n` +
        '  Point it at a disposable deployment and set RUN_TAK_API_MUTATION_E2E=1.',
    );
  }
});
