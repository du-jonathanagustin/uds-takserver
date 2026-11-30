/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

/**
 * Environment-driven configuration for the API suite.
 *
 * Two ways to authenticate, chosen by what the environment provides:
 *
 *   certificate  TAK_CLIENT_CERT and TAK_CLIENT_KEY name an admin client
 *                certificate. Requests go to TAK_CERT_URL, the 8443 connector.
 *                This is how the UDS package is reached: its users sign in
 *                through Keycloak, so there is no password to grant a token for.
 *   password     TAK_ADMIN_PASSWORD names a file-auth admin. Requests go to
 *                TAK_BASE_URL, the 8446 connector, with a bearer token from the
 *                password grant. This is for a standalone server built from the
 *                same source.
 *
 * Specs that test the password grant itself skip in certificate mode.
 */
export type AuthMode = 'certificate' | 'password';

export interface TakConfig {
  mode: AuthMode;
  /** Base URL every authenticated API request goes to. */
  baseURL: string;
  /**
   * Base URL of the application API for requests that carry no credentials.
   * In password mode that is the same connector the suite signs in on. In
   * certificate mode it is TAK_SSO_URL, the browser route through the tenant
   * gateway: the 8443 connector cannot be used, because it refuses a client
   * with no certificate during the TLS handshake. Unset skips those tests.
   */
  anonymousBaseURL?: string;
  /**
   * The 8446 connector on the deployed package (TAK_HTTPS_URL), which is
   * limited to enrollment. It has its own contract tests; what it answers is
   * not evidence about the application API's authorization.
   */
  enrollmentBaseURL?: string;
  /** Admin client certificate, PEM. Certificate mode only. */
  clientCertificate?: { certPath: string; keyPath: string; passphrase?: string };
  /** File-auth admin. Password mode only. */
  admin: { username: string; password: string };
  /** A deliberately wrong password for negative-path tests. */
  wrongPassword: string;
}

const certPath = process.env.TAK_CLIENT_CERT;
const keyPath = process.env.TAK_CLIENT_KEY;
const mode: AuthMode = certPath && keyPath ? 'certificate' : 'password';

export const config: TakConfig = {
  mode,
  baseURL:
    mode === 'certificate'
      ? (process.env.TAK_CERT_URL ?? 'https://takserver-api.uds.dev')
      : (process.env.TAK_BASE_URL ?? 'https://localhost:8446'),
  anonymousBaseURL:
    mode === 'certificate'
      ? process.env.TAK_SSO_URL || undefined
      : (process.env.TAK_BASE_URL ?? 'https://localhost:8446'),
  enrollmentBaseURL: mode === 'certificate' ? process.env.TAK_HTTPS_URL || undefined : undefined,
  clientCertificate:
    mode === 'certificate'
      ? { certPath: certPath!, keyPath: keyPath!, passphrase: process.env.TAK_CLIENT_KEY_PASSPHRASE || undefined }
      : undefined,
  admin: {
    username: process.env.TAK_ADMIN_USERNAME ?? 'admin',
    password: process.env.TAK_ADMIN_PASSWORD ?? '',
  },
  wrongPassword: process.env.TAK_WRONG_PASSWORD ?? 'WrongPass000!!',
};

/** True when the suite can ask the server for a password-grant token. */
export const passwordGrantAvailable = mode === 'password';

/** A password that fails TAK's complexity policy, used to assert the policy. */
export const NON_COMPLIANT_PASSWORD = 'atakatak';

/**
 * Statuses that count as refusing a request for lack of credentials: 401 and
 * 403 from the server, and in certificate mode a 302 to the login page, since
 * that deployment sits behind an identity provider.
 */
export const REJECTED_STATUSES: readonly number[] = mode === 'certificate' ? [401, 403, 302] : [401, 403];

/** A path no controller maps, for asking what a route does before routing. */
export const UNMAPPED_PATH = '/Marti/api/e2e-no-such-route';

/**
 * Statuses that refuse an anonymous write on the application route, given what
 * that route answered an anonymous POST to UNMAPPED_PATH. On the deployed
 * package the web connector answered 405 to every anonymous POST, PUT and
 * DELETE (200 operations) and redirected every GET to the login page. A 405
 * for a path no controller maps cannot come from a controller, so when the
 * control is 405 the refusal happens before routing and 405 is a rejection.
 * When the control is anything else, 405 is not accepted.
 */
export function rejectedWriteStatuses(controlStatus: number): readonly number[] {
  return controlStatus === 405 ? [...REJECTED_STATUSES, 405] : REJECTED_STATUSES;
}

/**
 * What the enrollment-only 8446 connector may answer a request with no
 * credentials: a refusal, or 405 for a method it does not serve. On the first
 * run against the deployed package it answered 405 to every anonymous POST,
 * PUT and DELETE (202 operations). This is the contract of that connector and
 * nothing more; it is asserted only against that connector.
 */
export const ENROLLMENT_CONNECTOR_STATUSES: readonly number[] = [401, 403, 302, 405];
