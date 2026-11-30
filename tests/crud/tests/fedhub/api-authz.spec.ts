/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { readFileSync } from 'node:fs';
import https from 'node:https';
import type { TLSSocket } from 'node:tls';
import { expect, test } from '@playwright/test';

/**
 * Authorization behaviour of the Federation Hub API.
 *
 * The hub's `:9100` listener is built by FederationHubUIServer with clientAuth REQUIRE,
 * and SecurityConfig denies the OAuth login routes on that listener while permitting them
 * only on the separate OAuth port. Nothing asserted these guarantees, so a regression that
 * opened the API would have gone unnoticed.
 */

/**
 * The CA that signed the hub's server certificate. Both requests below verify
 * the server against it, so a wrong CA or a wrong host name fails the test
 * instead of passing as "the hub refused the client".
 */
const caPath = process.env.FEDHUB_CA_CERT;

/** TLS alerts a server sends when it requires a client certificate and got none. */
const CLIENT_CERTIFICATE_REFUSED = [
  'ERR_SSL_TLSV13_ALERT_CERTIFICATE_REQUIRED',
  'ERR_SSL_SSLV3_ALERT_HANDSHAKE_FAILURE',
  'ERR_SSL_SSLV3_ALERT_BAD_CERTIFICATE',
];

interface Outcome {
  status?: number;
  /** Node's error code, for example ERR_SSL_TLSV13_ALERT_CERTIFICATE_REQUIRED. */
  code?: string;
  /** True once the server's certificate chain and host name verified. */
  serverVerified: boolean;
}

function get(url: string, clientCertificate?: { cert: Buffer; key: Buffer }): Promise<Outcome> {
  return new Promise<Outcome>(resolve => {
    let serverVerified = false;
    const request = https.get(url, { ca: readFileSync(caPath!), ...clientCertificate }, response => {
      response.resume();
      resolve({ status: response.statusCode, serverVerified });
    });
    request.on('socket', socket => {
      socket.on('secureConnect', () => {
        serverVerified = (socket as TLSSocket).authorized;
      });
    });
    request.on('error', (error: NodeJS.ErrnoException) => resolve({ code: error.code ?? String(error), serverVerified }));
    request.setTimeout(10_000, () => {
      request.destroy();
      resolve({ code: 'timeout', serverVerified });
    });
  });
}

test.describe('Federation Hub API authorization', () => {
  test.beforeAll(() => {
    expect(caPath, 'set FEDHUB_CA_CERT to the CA that signed the hub certificate').toBeTruthy();
  });

  test('an authorized certificate reaches the API', async ({ baseURL }) => {
    // Positive control. Without it, a hub that is merely down, or a CA or host
    // name that does not verify, would make the refusal below pass and read as
    // a clean security result.
    const result = await get(`${baseURL}/api/isAdmin`, {
      cert: readFileSync(process.env.FEDHUB_CLIENT_CERT!),
      key: readFileSync(process.env.FEDHUB_CLIENT_KEY!),
    });

    expect(result.code, 'the server certificate must verify against FEDHUB_CA_CERT').toBeUndefined();
    expect(result.serverVerified).toBe(true);
    expect(result.status).toBe(200);
  });

  test('the API refuses a connection that presents no client certificate', async ({ baseURL }) => {
    // Same CA and same verification as the control; only the client certificate
    // is missing. A chain or host name error has a different code and fails here.
    const result = await get(`${baseURL}/api/getBrokerConfig`);

    expect(result.status, 'the API must not answer an anonymous caller').toBeUndefined();
    expect(result.serverVerified, 'the server certificate must verify before the refusal counts').toBe(true);
    expect(CLIENT_CERTIFICATE_REFUSED).toContain(result.code);
  });

  test('the OAuth login routes are denied on the mutual-TLS listener', async ({ request }) => {
    // SecurityConfig denies these on the main port; they are served only on oauthPort.
    for (const path of ['/api/oauth/login/auth', '/api/oauth/login/redirect?code=x&state=y']) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(403);
    }
  });

  test('the auth-server name is unavailable while OAuth is disabled', async ({ request }) => {
    // FederationHubUIOAuthApi returns NOT_FOUND unless allowOauth is set, which is how the
    // UI decides whether to offer a login button.
    test.skip(
      process.env.RUN_FEDHUB_OAUTH_E2E === '1',
      'OAuth is enabled for this run, so the auth server name is expected to resolve',
    );

    const response = await request.get('/api/oauth/login/authserver');
    expect(response.status()).toBe(404);
  });

  test('unknown paths fall through to the single-page app rather than the API', async ({ request }) => {
    // Recorded because it shapes how API clients must detect errors: an unrecognised
    // /api path returns the Angular shell with 200, not a 404, so callers cannot treat a
    // 200 as proof that an endpoint exists.
    const response = await request.get('/api/thisEndpointDoesNotExist');
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('<html');
  });
});
