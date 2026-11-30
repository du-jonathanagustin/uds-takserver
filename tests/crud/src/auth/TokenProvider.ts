/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { request, type APIRequestContext } from '@playwright/test';
import { config } from '../config.js';

/**
 * Obtains OAuth2 bearer tokens from TAK Server's password-grant endpoint
 * (`POST /oauth/token` on :8446). This is the same credential path the web
 * login uses; a successful grant returns a signed JWT.
 */
export interface TokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
}

export async function requestToken(
  username: string,
  password: string,
): Promise<{ status: number; body: Partial<TokenResponse> & Record<string, unknown> }> {
  const ctx: APIRequestContext = await request.newContext({
    baseURL: config.baseURL,
    ignoreHTTPSErrors: true,
  });
  try {
    const res = await ctx.post('/oauth/token', {
      form: { grant_type: 'password', username, password },
    });
    let body: Record<string, unknown> = {};
    try {
      body = await res.json();
    } catch {
      /* non-JSON error body */
    }
    return { status: res.status(), body };
  } finally {
    await ctx.dispose();
  }
}

/** Convenience: fetch a valid admin bearer token (throws if the grant fails). */
export async function adminToken(): Promise<string> {
  const { status, body } = await requestToken(config.admin.username, config.admin.password);
  if (status !== 200 || !body.access_token) {
    throw new Error(`admin token grant failed (HTTP ${status}): ${JSON.stringify(body)}`);
  }
  return body.access_token as string;
}

/** Decode a JWT payload without verifying (for claim assertions in tests). */
export function decodeJwt(token: string): Record<string, unknown> {
  const [, payload] = token.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}
