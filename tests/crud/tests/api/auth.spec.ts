/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { requestToken, decodeJwt } from '../../src/auth/TokenProvider.js';
import { NON_COMPLIANT_PASSWORD } from '../../src/config.js';
import { passwordGrantAvailable } from '../../src/config.js';

/**
 * Authentication surface: the OAuth2 password grant, the JWT it issues, and the
 * negative paths. Together with surface.spec.ts (which proves every endpoint is
 * auth-gated) this covers the security-authentication surface end to end.
 */
test.describe('OAuth password grant @api @auth', () => {
  test.skip(!passwordGrantAvailable, 'needs a file-auth admin password; this deployment signs in with a certificate');
  test('valid credentials mint a signed JWT @smoke', async ({ creds }) => {
    const { status, body } = await requestToken(creds.admin.username, creds.admin.password);
    expect(status).toBe(200);
    expect(body.access_token, 'access_token present').toBeTruthy();
    expect(body.token_type?.toLowerCase()).toBe('bearer');

    const claims = decodeJwt(body.access_token as string);
    expect(claims.sub, 'subject is the admin user').toBe(creds.admin.username);
    expect(Number(claims.exp), 'expiry is in the future').toBeGreaterThan(Number(claims.iat));
  });

  test('wrong password is rejected @security', async ({ creds }) => {
    const { status, body } = await requestToken(creds.admin.username, creds.wrongPassword);
    expect(status).toBe(401);
    expect(body.access_token).toBeUndefined();
  });

  test('unknown user is rejected @security', async ({ creds }) => {
    const { status } = await requestToken('no-such-user', creds.admin.password);
    expect(status).toBe(401);
  });

  test('a non-compliant password could never have been a valid credential @security', async () => {
    // Documents TAK's password-complexity policy: "atakatak" fails it, so it can
    // neither be set (UserManager rejects it) nor authenticate here.
    const { status } = await requestToken('admin', NON_COMPLIANT_PASSWORD);
    expect(status).toBe(401);
  });
});

/**
 * Session and role-gated transfer surfaces. Both are reachable on the API port but
 * behave differently to the resource endpoints, so their contracts are pinned here
 * alongside the rest of the authentication surface.
 */
test.describe('Session and role-gated surfaces @api @auth', () => {
  test('logout answers on the API port', async ({ api }) => {
    const response = await api.get('/logout');
    expect(response.status()).toBe(200);
  });

  test('the XMPP transfer route is gated to the XMPP connector', async ({ api }) => {
    // RolePortUserServiceWrapper maps 8445 to ROLE_XMPP and 8446 to
    // ROLE_NO_CLIENT_CERT, so a valid API token is still refused here: the route is
    // reachable only through the XMPP port, not by holding the right credential.
    const response = await api.get('/Marti/api/xmpp/transfer/e2e-uid/transfer.txt');
    expect(response.status()).toBe(403);
  });
});
