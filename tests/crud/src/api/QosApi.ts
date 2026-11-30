/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * One tier of a rate limiter: once the server holds at least `clientThresholdCount`
 * clients, reporting is throttled to `reportingRateLimitSeconds`.
 */
export interface RateLimitRule {
  clientThresholdCount: number;
  reportingRateLimitSeconds: number;
}

export interface RateLimiter {
  enabled?: boolean;
  rateLimitRule?: RateLimitRule[];
}

/** The three limiters QoS exposes, as returned by GET /Marti/api/qos/conf. */
export interface QosConfiguration {
  deliveryRateLimiter?: RateLimiter;
  readRateLimiter?: RateLimiter;
  dosRateLimiter?: RateLimiter;
}

/**
 * Resource client for the QoS rate limiting configuration.
 *
 * The limiters degrade reporting as client count grows, which is a runtime tuning
 * surface rather than a CoreConfig one: the setters take effect immediately and the
 * server reports the active limit separately from the configured tiers.
 *
 *   READ    GET /Marti/api/qos/conf                     -> {deliveryRateLimiter,…}
 *   ACTIVE  GET /Marti/api/qos/ratelimit/{kind}/active  -> the limit in force now
 *   ENABLE  PUT /Marti/api/qos/{kind}/enable   (json boolean)
 *   SET     PUT /Marti/api/qos/{kind}/set      (json RateLimitRule[])
 *
 * `kind` is delivery, read or dos; only delivery and read expose a setter.
 */
export class QosApi {
  private readonly base = '/Marti/api/qos';
  constructor(private readonly api: ApiClient) {}

  conf = (): Promise<APIResponse> => this.api.get(`${this.base}/conf`);

  activeLimit = (kind: 'delivery' | 'read' | 'dos'): Promise<APIResponse> =>
    this.api.get(`${this.base}/ratelimit/${kind}/active`);

  enable = (kind: 'delivery' | 'read' | 'dos', enabled: boolean): Promise<APIResponse> =>
    this.api.put(`${this.base}/${kind}/enable`, enabled);

  setRules = (kind: 'delivery' | 'read', rules: RateLimitRule[]): Promise<APIResponse> =>
    this.api.put(`${this.base}/${kind}/set`, rules);

  /** The configuration block, unwrapped from the server's envelope. */
  async configuration(): Promise<QosConfiguration> {
    const response = await this.conf();
    const body = (await response.json()) as { data: QosConfiguration };
    return body.data ?? {};
  }
}
