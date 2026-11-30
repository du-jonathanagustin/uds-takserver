/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const docker = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '.github', 'container-and-chart', 'docker');

/**
 * Whether the server under test was built with the source patch that gives the
 * three doubly-declared mission routes their own paths.
 *
 * The suite and the image build come from one checkout, and both the image
 * build and the standalone rig apply every patch in that directory. So the
 * file being there is the server having it. Set TAK_MISSION_ROUTES_PATCHED to
 * 0 or 1 to test a server built from another tree.
 */
export const missionRoutesPatched =
  process.env.TAK_MISSION_ROUTES_PATCHED !== undefined
    ? process.env.TAK_MISSION_ROUTES_PATCHED === '1'
    : existsSync(join(docker, 'mission-route-paths.patch'));
