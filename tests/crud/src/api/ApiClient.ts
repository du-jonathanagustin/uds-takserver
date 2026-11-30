/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { appendFileSync } from 'node:fs';
import { request, type APIRequestContext, type APIResponse } from '@playwright/test';
import { config } from '../config.js';
import { adminToken, requestToken } from '../auth/TokenProvider.js';
import type { HttpMethod } from '../openapi.js';

/**
 * Records every request the suite makes, when TAK_RECORD_REQUESTS names a file.
 *
 * Endpoint coverage cannot be read off the source: clients build paths from a base
 * and a guid, so the literal string an OpenAPI document declares never appears
 * anywhere to grep for. Recording what actually goes over the wire is the only
 * measure that does not undercount. scripts/report-api-coverage.py reads the file.
 */
const RECORD_TO = process.env.TAK_RECORD_REQUESTS;

function record(method: string, path: string): void {
  if (!RECORD_TO) return;
  try {
    appendFileSync(RECORD_TO, `${method.toUpperCase()} ${path.split('?')[0]}\n`);
  } catch {
    /* recording is diagnostic; never fail a test over it */
  }
}

/**
 * Thin, authenticated wrapper over Playwright's request context for the Marti
 * REST API (8443 with the admin certificate, or 8446 with a bearer token). Resource clients (MissionApi, …) build on this;
 * tests use it directly for surface/auth coverage. Every helper returns the raw
 * APIResponse so tests can assert status + body.
 */
export class ApiClient {
  private constructor(private readonly ctx: APIRequestContext) {}

  /** Authenticated client: the admin client certificate, or an admin bearer token. */
  static async createAuthenticated(): Promise<ApiClient> {
    if (config.mode === 'certificate') {
      const ctx = await request.newContext({
        baseURL: config.baseURL,
        ignoreHTTPSErrors: true,
        clientCertificates: [{ origin: new URL(config.baseURL).origin, ...config.clientCertificate! }],
      });
      return new ApiClient(ctx);
    }
    const token = await adminToken();
    const ctx = await request.newContext({
      baseURL: config.baseURL,
      ignoreHTTPSErrors: true,
      extraHTTPHeaders: { Authorization: `Bearer ${token}` },
    });
    return new ApiClient(ctx);
  }

  /** Client signed in as another user with a password, where the deployment has a password login. */
  static async createForUser(username: string, password: string): Promise<ApiClient> {
    const { status, body } = await requestToken(username, password);
    if (status !== 200 || !body.access_token) {
      throw new Error(`token grant for ${username} failed (HTTP ${status})`);
    }
    const ctx = await request.newContext({
      baseURL: config.baseURL,
      ignoreHTTPSErrors: true,
      extraHTTPHeaders: { Authorization: `Bearer ${body.access_token}` },
    });
    return new ApiClient(ctx);
  }

  /**
   * Client with no credentials, for auth-enforcement tests. Redirects are not
   * followed, so a redirect to a login page is seen as the refusal it is.
   */
  static async createAnonymous(baseURL: string = config.anonymousBaseURL ?? config.baseURL): Promise<ApiClient> {
    const ctx = await request.newContext({
      baseURL,
      ignoreHTTPSErrors: true,
      maxRedirects: 0,
    });
    return new ApiClient(ctx);
  }

  get = (path: string, params?: Record<string, string | number | boolean>): Promise<APIResponse> =>
    (record('get', path), this.ctx.get(path, { params }));

  post = (path: string, data?: unknown, params?: Record<string, string | number | boolean>): Promise<APIResponse> =>
    (record('post', path), this.ctx.post(path, { data: data as any, params }));

  put = (path: string, data?: unknown, params?: Record<string, string | number | boolean>): Promise<APIResponse> =>
    (record('put', path), this.ctx.put(path, { data: data as any, params }));

  head = (path: string): Promise<APIResponse> => (record('head', path), this.ctx.head(path));

  delete = (path: string, params?: Record<string, string | number | boolean>): Promise<APIResponse> =>
    (record('delete', path), this.ctx.delete(path, { params }));

  /**
   * Multipart upload. Several endpoints declare `application/json` in the OpenAPI
   * document while their schema is `{file: binary}`; those want a multipart body and
   * answer 500 to JSON.
   */
  postMultipart = (
    path: string,
    multipart: Record<string, string | { name: string; mimeType: string; buffer: Buffer }>,
  ): Promise<APIResponse> => (record('post', path), this.ctx.post(path, { multipart }));

  /** GET with a JSON body, which one search endpoint reads its points from. */
  getWithBody = (path: string, data: unknown): Promise<APIResponse> =>
    (record('get', path), this.ctx.get(path, { data: data as any }));

  /** POST a raw body, as the file upload endpoints take it. */
  postRaw = (
    path: string,
    body: Buffer,
    contentType: string,
    params?: Record<string, string | number | boolean>,
    headers: Record<string, string> = {},
  ): Promise<APIResponse> =>
    (record('post', path), this.ctx.post(path, { data: body, params, headers: { 'Content-Type': contentType, ...headers } }));

  /** PUT a raw body. */
  putRaw = (
    path: string,
    body: Buffer,
    contentType: string,
    params?: Record<string, string | number | boolean>,
  ): Promise<APIResponse> =>
    (record('put', path), this.ctx.put(path, { data: body, params, headers: { 'Content-Type': contentType } }));

  /** PUT a bare string, for the endpoints that read the body as text and not JSON. */
  putText = (path: string, body: string): Promise<APIResponse> =>
    (record('put', path), this.ctx.put(path, { data: Buffer.from(body), headers: { 'Content-Type': 'application/json' } }));

  /** Dispatch by HTTP method — used by the spec-driven surface tests. */
  request = (method: HttpMethod, path: string, data?: unknown): Promise<APIResponse> => {
    switch (method) {
      case 'get': return this.get(path);
      case 'post': return this.post(path, data);
      case 'put': return this.put(path, data);
      case 'delete': return this.delete(path);
      case 'patch': return this.ctx.patch(path, { data: data as any });
    }
  };

  dispose = (): Promise<void> => this.ctx.dispose();
}
