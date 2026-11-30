/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * Resource client for the CoT REST surface (tags `cot-api` + `cot-query-api`,
 * resource `CotRest`). This is the read/query face of TAK's Cursor-on-Target
 * (CoT) situational-awareness store: it looks up tracks by UID, by time/bbox
 * window, and reports the server's CoT clock. It has **no** create/update/delete
 * — CoT events are ingested by connected TAK clients over streaming network
 * inputs (TCP/UDP/TLS), not authored through this REST tag — so the lifecycle
 * this client models is a *query journey*, verified against the running server:
 *
 *   CLOCK   GET  /Marti/api/cot/search/date                 -> 200, epoch-millis number
 *   QUERY   POST /Marti/api/cot            (JSON string[])   -> 200, application/xml <events>…
 *           GET  /Marti/api/cot            (JSON string[])   -> 200 (body-bearing twin of POST)
 *   LATEST  GET  /Marti/api/cot/xml/{uid}                    -> 200 XML / 404 if unknown
 *   HISTORY GET  /Marti/api/cot/xml/{uid}/all?secago|start|end -> 200 XML / 404 if unknown
 *   SA      GET  /Marti/api/cot/sa?start&end&bbox            -> 200 XML / 404 no rows (start,end required)
 *   MATCH   GET  /Marti/api/cot/matchUid?search              -> 200 / 404 NOT_FOUND when nothing matches
 *   SEARCH  GET  /Marti/api                                  -> saved CoT searches (cot-query-api)
 *           GET  /Marti/api/cot/search/{id}                  -> one saved search (cot-query-api)
 *
 * Every status/shape above was observed live before it was asserted; see
 * cotrest.crud.spec.ts for the grounded expectations.
 */
export class CotRestApi {
  private readonly base = '/Marti/api';
  constructor(private readonly api: ApiClient) {}

  /** Drop undefined-valued keys so optional query params are simply omitted. */
  private static params(
    p: Record<string, string | number | boolean | undefined>,
  ): Record<string, string | number | boolean> {
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as Record<
      string,
      string | number | boolean
    >;
  }

  /** getDate — the server's current CoT time, returned as an epoch-millis number. */
  getServerDate = (): Promise<APIResponse> => this.api.get(`${this.base}/cot/search/date`);

  /** getCotEvents_1 — bulk latest-SA lookup for a set of UIDs (POST carries the body). */
  queryByUids = (uids: string[]): Promise<APIResponse> => this.api.post(`${this.base}/cot`, uids);

  /**
   * getCotEvents — GET twin of {@link queryByUids}. The endpoint requires a JSON
   * body of UIDs; the shared `ApiClient.get` helper sends none, so this exercises
   * the endpoint's body-required guard (observed: 400 "Invalid Request Body").
   */
  queryByUidsGet = (): Promise<APIResponse> => this.api.get(`${this.base}/cot`);

  /** getCotEvent — latest CoT XML for one UID (404 when the UID is unknown). */
  getLatestXml = (uid: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/cot/xml/${encodeURIComponent(uid)}`);

  /** getAllCotEvents — historical CoT XML for one UID within a time window (404 when unknown). */
  getAllXml = (
    uid: string,
    opts: { secago?: number; start?: string; end?: string } = {},
  ): Promise<APIResponse> =>
    this.api.get(`${this.base}/cot/xml/${encodeURIComponent(uid)}/all`, CotRestApi.params(opts));

  /** getCotEventsByTimeAndBbox — SA query over a time window and optional bbox (start & end required). */
  getSaByTimeAndBbox = (opts: {
    start: string;
    end: string;
    left?: number;
    bottom?: number;
    right?: number;
    top?: number;
    isFiltered?: boolean;
  }): Promise<APIResponse> => this.api.get(`${this.base}/cot/sa`, CotRestApi.params(opts));

  /** getCotEventsByTimeAndBbox with the required start/end omitted (observed: 400). */
  getSaMissingParams = (): Promise<APIResponse> => this.api.get(`${this.base}/cot/sa`);

  /** matchUid — search persisted CoT by UID substring (404 NOT_FOUND when nothing matches). */
  matchUid = (search: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/cot/matchUid`, { search });

  /** getAllSearches (cot-query-api) — list saved CoT searches. */
  listSearches = (): Promise<APIResponse> => this.api.get(this.base);

  /** getSearch (cot-query-api) — fetch one saved CoT search by id. */
  getSearch = (id: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/cot/search/${encodeURIComponent(id)}`);
}
