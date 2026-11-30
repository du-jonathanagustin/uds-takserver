/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * A predicate data feed as accepted by the create/update endpoints. Mirrors the
 * `PredicateDataFeed` schema in openapi.json; only the fields the lifecycle
 * exercises are typed. `uuid` is server-assigned on create and must be echoed
 * back on update.
 */
export interface PredicateDataFeed {
  uuid?: string;
  name: string;
  predicateLang: string;
  dataSourceEndpoint: string;
  predicate: string;
  authType: string;
  tags: string[];
  archive: boolean;
  sync: boolean;
  filterGroups: string[];
  federated: boolean;
}

/**
 * Resource client for the Data Feed API (tag "data-feed-api"). Models the
 * create→read→update→delete lifecycle of a *predicate* data feed, recovered from
 * the running server:
 *   CREATE  POST   /Marti/api/datafeeds/predicate  (json PredicateDataFeed)  -> 200 (server assigns uuid)
 *   READ    GET    /Marti/api/datafeeds/predicate/{uuid}                     -> 200
 *   LIST    GET    /Marti/api/datafeeds                                      -> 200 (array of feeds)
 *   UPDATE  PUT    /Marti/api/datafeeds/predicate  (json PredicateDataFeed)  -> 200
 *   DELETE  DELETE /Marti/api/datafeeds/predicate/{uuid}                     -> 200
 *   (read after delete -> 400 Bad Request, "does not exist")
 *
 * Observed group-visibility rule: a feed created with an empty `filterGroups` is
 * pinned to the anonymous scope and becomes invisible *and* undeletable to an
 * authenticated admin (403 on read/delete). `feed()` therefore defaults
 * `filterGroups` to ['__ANON__'] — the only group the tenant defines — so the
 * feed is readable, listable, and cleanly deletable by the admin token.
 */
export class DataFeedApi {
  private readonly base = '/Marti/api/datafeeds';
  constructor(private readonly api: ApiClient) {}

  /**
   * Build a valid predicate-feed body with observed-safe defaults. Callers pass
   * a unique `name` and override only what the step under test changes.
   */
  static feed(name: string, overrides: Partial<PredicateDataFeed> = {}): PredicateDataFeed {
    return {
      name,
      predicateLang: 'XPATH',
      dataSourceEndpoint: 'https://example.com/e2e-feed',
      predicate: '//event',
      authType: 'ANONYMOUS',
      tags: ['e2e'],
      archive: false,
      sync: false,
      filterGroups: ['__ANON__'],
      federated: false,
      ...overrides,
    };
  }

  /** All feeds visible to the caller's groups. */
  list = (): Promise<APIResponse> => this.api.get(this.base);

  /** Create a predicate feed; the response body carries the server-assigned uuid. */
  create = (feed: PredicateDataFeed): Promise<APIResponse> =>
    this.api.post(`${this.base}/predicate`, feed);

  /** Read a single predicate feed by its server-assigned uuid. */
  get = (uuid: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/predicate/${encodeURIComponent(uuid)}`);

  /** Update a predicate feed in place; `feed.uuid` selects the target. */
  update = (feed: PredicateDataFeed): Promise<APIResponse> =>
    this.api.put(`${this.base}/predicate`, feed);

  /** Delete a predicate feed by uuid. */
  remove = (uuid: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/predicate/${encodeURIComponent(uuid)}`);
}
