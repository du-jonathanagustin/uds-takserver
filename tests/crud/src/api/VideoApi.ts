/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/** A single video feed within a connection (subset of the server's FeedV2 shape). */
export interface VideoFeed {
  uuid: string;
  alias?: string;
  active?: boolean;
  url?: string;
}

/**
 * A video connection (the server calls it a videoCollection). `uuid` is the
 * identity used in the per-resource `{uid}` path; the rest are optional metadata.
 */
export interface VideoConnection {
  uuid: string;
  alias?: string;
  active?: boolean;
  classification?: string;
  thumbnail?: string;
  feeds?: VideoFeed[];
}

/**
 * Resource client for the Video Connection Manager v2 API. Models the
 * create→read→update→delete lifecycle recovered from the running server:
 *   CREATE  POST   /Marti/api/video        (json {videoConnections:[…]})  -> 200
 *   READ    GET    /Marti/api/video/{uid}                                 -> 200 (404 if absent)
 *   LIST    GET    /Marti/api/video                                       -> 200 {videoConnections:[…]}
 *   UPDATE  PUT    /Marti/api/video/{uid}   (json VideoConnection)        -> 200
 *   DELETE  DELETE /Marti/api/video/{uid}                                 -> 200
 *   (read after delete -> 404 Not Found)
 *
 * The write endpoints (create/update/delete) return an empty 200 body, so tests
 * assert status on writes and read the resource back to verify the effect.
 */
export class VideoApi {
  private readonly base = '/Marti/api/video';
  constructor(private readonly api: ApiClient) {}

  /** List all connections. Optional `protocol` filters the collection. */
  list = (protocol?: string): Promise<APIResponse> =>
    this.api.get(this.base, protocol ? { protocol } : undefined);

  /** Create one connection (wrapped in the VideoCollections envelope the API expects). */
  create = (connection: VideoConnection): Promise<APIResponse> =>
    this.api.post(this.base, { videoConnections: [connection] });

  /** Read a single connection by its uuid. */
  get = (uid: string): Promise<APIResponse> => this.api.get(`${this.base}/${encodeURIComponent(uid)}`);

  /** Replace a connection's contents by uuid. */
  update = (uid: string, connection: VideoConnection): Promise<APIResponse> =>
    this.api.put(`${this.base}/${encodeURIComponent(uid)}`, connection);

  /** Delete a connection by uuid. */
  remove = (uid: string): Promise<APIResponse> => this.api.delete(`${this.base}/${encodeURIComponent(uid)}`);
}
