/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * Resource client for the Mission API (the largest TAK surface, 112 ops). Models
 * the create→read→update→delete lifecycle recovered from the running server:
 *   CREATE  PUT    /Marti/api/missions/{name}?creatorUid&description&tool  -> 201
 *   READ    GET    /Marti/api/missions/{name}                              -> 200
 *   UPDATE  PUT    /Marti/api/missions/{name}/keywords  (json string[])    -> 200
 *   DELETE  DELETE /Marti/api/missions/{name}?creatorUid&deepDelete=true   -> 200
 *   (read after delete -> 410 Gone)
 */
export class MissionApi {
  private readonly base = '/Marti/api/missions';
  constructor(private readonly api: ApiClient) {}

  list = (): Promise<APIResponse> => this.api.get(this.base);

  create = (name: string, opts: { creatorUid: string; description?: string; tool?: string }): Promise<APIResponse> =>
    this.api.put(`${this.base}/${encodeURIComponent(name)}`, undefined, {
      creatorUid: opts.creatorUid,
      description: opts.description ?? 'e2e mission',
      tool: opts.tool ?? 'public',
    });

  get = (name: string): Promise<APIResponse> => this.api.get(`${this.base}/${encodeURIComponent(name)}`);

  setKeywords = (name: string, keywords: string[], creatorUid: string): Promise<APIResponse> =>
    this.api.put(`${this.base}/${encodeURIComponent(name)}/keywords`, keywords, { creatorUid });

  remove = (name: string, creatorUid: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/${encodeURIComponent(name)}`, { creatorUid, deepDelete: true });
}
