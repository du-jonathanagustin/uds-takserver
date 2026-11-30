/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/** Request shape for both generators. `expiration` is a day count, not seconds. */
export interface JwtTokenRequest {
  attributes?: Record<string, unknown>;
  expiration?: number;
}

export interface JwtTokenResponse {
  token: string;
  expiration: number;
}

/**
 * Resource client for the federation token authentication described in section
 * 12.6 of the Configuration Guide, where a federate presents a token instead of a
 * client certificate.
 *
 *   GENERATE      POST /Marti/api/generateFederationJwtToken        -> {token, expiration}
 *   GENERATE+SAVE POST /Marti/api/generateAndSaveFederationJwtToken -> {token, expiration}
 *
 * The save variant persists the token against the federate; the plain generator
 * hands it back without storing it, which is the manual-token flow.
 *
 * A stale bearer token makes these answer 302 to /login/refresh rather than 401,
 * so a redirect here means the caller's credential aged out, not that the request
 * was malformed.
 */
export class FederationTokenApi {
  private readonly base = '/Marti/api';
  constructor(private readonly api: ApiClient) {}

  generate = (request: JwtTokenRequest): Promise<APIResponse> =>
    this.api.post(`${this.base}/generateFederationJwtToken`, request);

  /**
   * Persists the issued token as a `<federate>` entry in CoreConfig, keyed by the
   * token itself. That entry is server state which outlives the request, and while
   * one exists `GET /Marti/api/federates` answers 500 - so a caller that saves a
   * token is responsible for removing it again.
   */
  generateAndSave = (request: JwtTokenRequest): Promise<APIResponse> =>
    this.api.post(`${this.base}/generateAndSaveFederationJwtToken`, request);

  /** Remove a saved token federate. The federate id is the token string itself. */
  remove = (token: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/federatedetails/${encodeURIComponent(token)}`);

  /** The issued token, unwrapped from the server's envelope. */
  async issue(request: JwtTokenRequest): Promise<JwtTokenResponse> {
    const body = (await (await this.generate(request)).json()) as { data: JwtTokenResponse };
    return body.data;
  }

  /** Decode a JWT payload without verifying it - enough to assert on claims. */
  static claims(token: string): Record<string, unknown> {
    const payload = token.split('.')[1] ?? '';
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    return JSON.parse(Buffer.from(padded, 'base64url').toString('utf8')) as Record<string, unknown>;
  }
}
