/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { operations, readOperations, fillPath, info, openapiVersion, type Operation } from '../../src/openapi.js';
import { config, ENROLLMENT_CONNECTOR_STATUSES, REJECTED_STATUSES, UNMAPPED_PATH, rejectedWriteStatuses } from '../../src/config.js';
import { writeFileSync } from 'node:fs';
import type { APIResponse, TestInfo } from '@playwright/test';

/**
 * EXHAUSTIVE, spec-driven coverage of the whole REST surface. The cases are
 * generated from the OpenAPI document recovered from the running server (and
 * cross-checked against the decompiled controllers — see FIDELITY.md), so this
 * file automatically tracks every endpoint the server exposes.
 *
 * Two properties are asserted across the entire surface:
 *   1. Auth enforcement — every PROTECTED operation rejects an unauthenticated
 *      caller (401/403). Mutation-safe: auth is denied before any handler runs.
 *   2. Reachability — every GET is routed and keeps the server up; bare endpoints
 *      (no path params) additionally must not 5xx, save a documented allow-list.
 *
 * The authentication surface itself (`/login/*`, `/oauth/*`, OIDC discovery) is
 * excluded from (1) — those are public by design (e.g. `.well-known` returns 200)
 * or are the login mechanism, not protected resources.
 */
const isAuthSurface = (path: string): boolean =>
  path.startsWith('/login') || path.startsWith('/oauth') || path.includes('/.well-known');

const ALL = operations().filter((o) => !isAuthSurface(o.path));
const READS = readOperations().filter((o) => !isAuthSurface(o.path));

// Bare (no-path-param) endpoints the single-container profile answers with a 5xx:
// subsystems it doesn't fully initialise (plugin-manager, retention, tls-signing)
// and a couple of non-data roots. A documented fidelity finding, not a defect.
// Endpoints WITH a path param are exempt from the health check entirely — a bogus
// probe id legitimately trips a NotFoundException/parseInt 500 (see FIDELITY.md).
const KNOWN_5XX = new Set<string>([
  '/Marti/api',
  '/Marti/api/ver',
  '/Marti/api/groupprefix',
  '/Marti/api/plugins/info/all',
  '/Marti/api/retention/missionarchive',
  '/Marti/api/retention/missionarchiveconfig',
  '/Marti/api/retention/policy',
  '/Marti/api/retention/service/schedule',
  '/Marti/api/tls/config',
  '/Marti/api/tls/makeClientKeyStore',
]);

const healthChecked = (op: Operation): boolean => op.pathParams.length === 0 && !KNOWN_5XX.has(op.path);

interface AnonymousResponse {
  /** application: the API the authenticated tests use. enrollment: the 8446 connector of a deployed package. */
  route: 'application' | 'enrollment';
  method: string;
  path: string;
  status: number;
  /** read (GET, HEAD) or write (POST, PUT, DELETE, PATCH). */
  methodClass: 'read' | 'write';
  /** The proxy in front of the server, or the server itself, by the response's Server header. */
  answeredBy: string;
  server: string;
}

const anonymousResponses: AnonymousResponse[] = [];

/**
 * Note who answered a request that carried no credentials. Envoy, which the
 * Istio gateways run, stamps `server: istio-envoy` (or `envoy`) on responses
 * it generates itself; a response passed through from TAK Server carries no
 * such header. This records it per route so the run shows it.
 */
function recordAnonymous(route: AnonymousResponse['route'], method: string, path: string, res: APIResponse): void {
  const server = res.headers()['server'] ?? '';
  anonymousResponses.push({
    route,
    method: method.toUpperCase(),
    path,
    status: res.status(),
    methodClass: /^(get|head)$/i.test(method) ? 'read' : 'write',
    answeredBy: /envoy/i.test(server) ? 'gateway' : 'tak-server',
    server,
  });
}

/**
 * One line per (route, status, answered by) combination, and the full list as
 * a file, so a run on a deployment shows what each route answers and whether
 * the gateway in front of the server or TAK Server itself answered.
 */
async function reportAnonymous(testInfo: TestInfo): Promise<void> {
  if (anonymousResponses.length === 0) return;
  const counts = new Map<string, number>();
  for (const r of anonymousResponses) {
    const key = `${r.route}: ${r.status} from ${r.answeredBy} (${r.methodClass})`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const lines = [...counts.entries()].sort().map(([key, n]) => `  ${String(n).padStart(4)}  ${key}`);
  console.log(`Responses to requests with no credentials:\n${lines.join('\n')}`);
  const file = testInfo.outputPath('anonymous-responses.json');
  writeFileSync(file, JSON.stringify(anonymousResponses, null, 1));
  await testInfo.attach('anonymous-responses', { path: file, contentType: 'application/json' });
}

test.describe('API surface (OpenAPI-driven) @api @surface', () => {
  test('recovered a non-trivial surface', () => {
    expect(operations().length).toBeGreaterThan(300);
    console.log(`OpenAPI ${openapiVersion} "${info.title}" — ${operations().length} operations, ${READS.length} protected reads`);
  });

  test('the certificate connector refuses a client that presents no certificate @security', async ({ playwright }) => {
    test.skip(config.mode !== 'certificate', 'only the 8443 connector requires a client certificate');
    const bare = await playwright.request.newContext({ baseURL: config.baseURL, ignoreHTTPSErrors: true });
    try {
      // Only the alerts a server sends for a missing client certificate. This
      // context does not verify the server, so no chain or host name error can
      // be mistaken for one.
      await expect(bare.get('/Marti/api/version')).rejects.toThrow(
        /alert certificate required|alert handshake failure|alert bad certificate/i,
      );
    } finally {
      await bare.dispose();
    }
  });

  test.describe('every protected operation rejects unauthenticated access @security', () => {
    let writeControl: number | undefined;
    for (const op of ALL) {
      test(`${op.method.toUpperCase()} ${op.path}`, async ({ anonApi }) => {
        test.skip(!config.anonymousBaseURL, 'set TAK_SSO_URL to the application route to test it without credentials');
        const res = await anonApi.request(op.method, fillPath(op.path));
        recordAnonymous('application', op.method, op.path, res);
        let allowed = REJECTED_STATUSES;
        if (res.status() === 405 && op.method.toLowerCase() !== 'get') {
          // Ask the route what it does with an anonymous write to a path no
          // controller maps. See rejectedWriteStatuses.
          writeControl ??= (await anonApi.request(op.method, UNMAPPED_PATH)).status();
          allowed = rejectedWriteStatuses(writeControl);
        }
        expect(allowed, `expected a rejection without credentials, got ${res.status()}`).toContain(res.status());
      });
    }

    test.afterAll(async ({}, testInfo) => reportAnonymous(testInfo));
  });

  // The deployed package limits its 8446 connector to enrollment. What it
  // answers says what that connector serves; it is not a test of the API's
  // authorization, which the block above runs against the application route.
  test.describe('the enrollment-only 8446 connector answers no API operation without credentials @security', () => {
    test.skip(!config.enrollmentBaseURL, 'only a deployed package has an enrollment-only connector (TAK_HTTPS_URL)');
    for (const op of ALL) {
      test(`${op.method.toUpperCase()} ${op.path}`, async ({ enrollmentApi }) => {
        const res = await enrollmentApi.request(op.method, fillPath(op.path));
        recordAnonymous('enrollment', op.method, op.path, res);
        expect(ENROLLMENT_CONNECTOR_STATUSES, `the enrollment connector answered ${res.status()}`).toContain(res.status());
      });
    }
    test.afterAll(async ({}, testInfo) => reportAnonymous(testInfo));
  });

  /**
   * Routes the server's controllers declare that its published document leaves
   * out. Found by comparing every @RequestMapping in the 5.7-RELEASE-14 source
   * with /v3/api-docs: the document covers every route except the error page,
   * three login routes, and these two HEAD routes. They sit beside published
   * GETs on the same paths and must be protected the same way.
   */
  const UNPUBLISHED_HEADS = ['/Marti/api/files/{hash}', '/Marti/api/device/profile/{name}/missionpackage'];

  test.describe('routes the published document leaves out reject unauthenticated access @security', () => {
    for (const path of UNPUBLISHED_HEADS) {
      test(`HEAD ${path}`, async ({ anonApi }) => {
        test.skip(!config.anonymousBaseURL, 'set TAK_SSO_URL to the application route to test it without credentials');
        const res = await anonApi.head(fillPath(path));
        recordAnonymous('application', 'head', path, res);
        expect(REJECTED_STATUSES, `expected a rejection without credentials, got ${res.status()}`).toContain(res.status());
      });
    }
  });

  test.describe('every GET is reachable with a valid token @smoke', () => {
    for (const op of READS) {
      test(`GET ${op.path}`, async ({ api }) => {
        const res = await api.get(fillPath(op.path));
        expect(res.status(), `no HTTP response from ${op.path}`).toBeGreaterThan(0);
        if (healthChecked(op)) {
          expect(res.status(), `unexpected server error on ${op.path}`).toBeLessThan(500);
        }
      });
    }
  });
});
