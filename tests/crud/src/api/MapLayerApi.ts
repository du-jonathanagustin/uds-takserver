/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * The subset of the MapLayer bean the CRUD journey sets. The server owns the
 * lifecycle metadata (`uid`, `createTime`, `modifiedTime`) — the `uid` in
 * particular is server-assigned on create and echoed back in the response, so a
 * client-supplied `uid` is ignored on POST and is only meaningful on PUT, where
 * it selects the row to update.
 */
export interface MapLayer {
  uid?: string;
  creatorUid?: string;
  name?: string;
  description?: string;
  type?: string;
  url?: string;
  enabled?: boolean;
  [key: string]: unknown;
}

/**
 * Resource client for the Map Layers API (tag "map-layers-api"). Models the
 * create→read→update→delete lifecycle recovered from the running server:
 *   CREATE  POST   /Marti/api/maplayers            (json MapLayer)   -> 200, ApiResponse<MapLayer> (server assigns uid)
 *   READ    GET    /Marti/api/maplayers/{uid}                        -> 500 on THIS build (see note)
 *   LIST    GET    /Marti/api/maplayers/all                          -> 200, ApiResponse<MapLayer[]>
 *   UPDATE  PUT    /Marti/api/maplayers            (json MapLayer)   -> 200, ApiResponse<MapLayer> (uid selects the row)
 *   DELETE  DELETE /Marti/api/maplayers/{uid}                        -> 200, empty body (idempotent)
 *
 * NOTE — read-by-uid is broken on this server build: GET /Marti/api/maplayers/{uid}
 * returns 500 with an HTML error page ("TAK Server resource unavailable or not
 * allowed.") for BOTH an existing and a non-existent uid, while the same layer is
 * fully readable through /all. The effective read is therefore the collection
 * endpoint filtered by the uid the create returned. This was observed live, not
 * assumed.
 */
export class MapLayerApi {
  private readonly base = '/Marti/api/maplayers';
  constructor(private readonly api: ApiClient) {}

  /** GET /Marti/api/maplayers/all — the full collection (used as the effective read). */
  list = (): Promise<APIResponse> => this.api.get(`${this.base}/all`);

  /** POST /Marti/api/maplayers — server assigns and returns the uid in `data.uid`. */
  create = (layer: MapLayer): Promise<APIResponse> => this.api.post(this.base, layer);

  /** GET /Marti/api/maplayers/{uid} — broken on this build (500); kept for surface coverage. */
  getByUid = (uid: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/${encodeURIComponent(uid)}`);

  /** PUT /Marti/api/maplayers — the `uid` in the body selects the row to update. */
  update = (layer: MapLayer): Promise<APIResponse> => this.api.put(this.base, layer);

  /** DELETE /Marti/api/maplayers/{uid} — 200 with empty body; idempotent. */
  remove = (uid: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/${encodeURIComponent(uid)}`);
}
