/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * Resource client for the CertManager surface, which spans two API tags:
 *
 *  - cert-manager-api        (enrollment / TLS) — issues client certificates.
 *  - cert-manager-admin-api  (certadmin)        — the issued-certificate inventory.
 *
 * Lifecycle recovered from the running server:
 *   INVENTORY  GET    /Marti/api/certadmin/cert[?username]        -> 200 ApiResponseListTakCert
 *   BUCKETS    GET    /Marti/api/certadmin/cert/{active|revoked|replaced|expired} -> 200 list
 *   READ       GET    /Marti/api/certadmin/cert/{hash}            -> 200 ApiResponseTakCert (500 if absent)
 *   EXPORT     GET    /Marti/api/certadmin/cert/download/{ids}    -> 200 application/zip
 *   REVOKE     DELETE /Marti/api/certadmin/cert/revoke/{ids}      -> 200 (no-op for absent ids)
 *   DELETE     DELETE /Marti/api/certadmin/cert/delete/{ids}      -> 200 (no-op for absent ids)
 *
 * The enrollment (create) endpoints below require a configured signing CA. On a node
 * without an enrollment TLS connector / CA they return 500 ("resource unavailable or
 * not allowed"); they are modelled here for completeness but exercised only as a
 * documented boundary (see the spec).
 */
export class CertManagerApi {
  private readonly admin = '/Marti/api/certadmin/cert';
  private readonly tls = '/Marti/api/tls';
  constructor(private readonly api: ApiClient) {}

  // ---- cert-manager-admin-api (certadmin inventory) ----

  /** Full issued-certificate inventory, optionally scoped to one owning username. */
  listAll = (username?: string): Promise<APIResponse> =>
    this.api.get(this.admin, username ? { username } : undefined);

  /** Certificates currently active (issued, not revoked/expired/replaced). */
  listActive = (): Promise<APIResponse> => this.api.get(`${this.admin}/active`);

  /** Certificates that have been revoked. */
  listRevoked = (): Promise<APIResponse> => this.api.get(`${this.admin}/revoked`);

  /** Certificates superseded by a re-issue. */
  listReplaced = (): Promise<APIResponse> => this.api.get(`${this.admin}/replaced`);

  /** Certificates past their expiration date. */
  listExpired = (): Promise<APIResponse> => this.api.get(`${this.admin}/expired`);

  /** Read a single certificate by its hash (500 when the hash is unknown). */
  getByHash = (hash: string): Promise<APIResponse> =>
    this.api.get(`${this.admin}/${encodeURIComponent(hash)}`);

  /** Revoke a single certificate by its hash (500 when the hash is unknown). */
  revokeByHash = (hash: string): Promise<APIResponse> =>
    this.api.delete(`${this.admin}/${encodeURIComponent(hash)}`);

  /** Download a single certificate (PEM) by its hash. */
  downloadByHash = (hash: string): Promise<APIResponse> =>
    this.api.get(`${this.admin}/${encodeURIComponent(hash)}/download`);

  /** Export a set of certificates by numeric id as a ZIP archive. */
  downloadByIds = (ids: number[]): Promise<APIResponse> =>
    this.api.get(`${this.admin}/download/${ids.join(',')}`);

  /** Batch-revoke certificates by numeric id (no-op for ids that own no cert). */
  revokeByIds = (ids: number[]): Promise<APIResponse> =>
    this.api.delete(`${this.admin}/revoke/${ids.join(',')}`);

  /** Batch-delete certificates by numeric id (no-op for ids that own no cert). */
  deleteByIds = (ids: number[]): Promise<APIResponse> =>
    this.api.delete(`${this.admin}/delete/${ids.join(',')}`);

  // ---- cert-manager-api (enrollment / TLS) ----

  /**
   * Enrollment TLS config - the name entries a signed certificate is stamped with.
   * Answers from CoreConfig alone and never touches the CA keystore, so it is 200 on
   * any chart deployment: the chart emits a <certificateSigning> block either way.
   */
  getTlsConfig = (): Promise<APIResponse> => this.api.get(`${this.tls}/config`);

  /**
   * Issue a client keystore for a uid - the server generates the key pair and signs
   * it. This is the call that needs the CA keystore to exist, and the only one that
   * proves enrollment works end to end.
   */
  makeClientKeyStore = (clientUid: string): Promise<APIResponse> =>
    this.api.get(`${this.tls}/makeClientKeyStore`, { clientUid });

  /**
   * Sign a client CSR, issuing a certificate. Requires a configured signing CA;
   * without one the server returns 500. Body is the PKCS#10 CSR (PEM, base64 body).
   */
  signClient = (csr: string, clientUid = ''): Promise<APIResponse> =>
    this.api.post(`${this.tls}/signClient`, csr, { clientUid });

  /**
   * The enrollment profile a client pulls after signing. 204 when the server has no
   * profile configured, which is the default - the endpoint exists whether or not
   * there is anything behind it.
   */
  enrollmentProfile = (clientUid: string): Promise<APIResponse> =>
    this.api.get('/Marti/api/tls/profile/enrollment', { clientUid });

  /** One file out of a named tool's profile package. */
  profileToolFile = (
    toolName: string,
    relativePath: string,
    clientUid: string,
  ): Promise<APIResponse> =>
    this.api.get(`/Marti/api/tls/profile/tool/${encodeURIComponent(toolName)}/file`, {
      relativePath,
      clientUid,
    });
}
