/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * Resource client for the Subscription API (tag "subscription-api"). Models the
 * lifecycle of a *static* subscription — a persistent, server-defined outbound
 * feed — recovered from the running TAK server:
 *   CREATE  POST   /Marti/api/subscriptions/add            (json tmpStaticSub)  -> 201
 *   READ    GET    /Marti/api/subscriptions/all                                 -> 200
 *   UPDATE  POST   /Marti/api/subscriptions/add            (same uid, upsert)   -> 201
 *   DELETE  DELETE /Marti/api/subscriptions/delete/{uid}                        -> 200
 *   (delete again -> 400 "Could not delete subscription with uid: …")
 *
 * Notes grounded in live probing (not the spec text):
 *  - `subscriptions/add` dereferences `xpath` and `filterGroups` without a null
 *    check, so both must be present (empty string is fine) or the server answers
 *    400. This client always supplies them.
 *  - There is no dedicated update endpoint; re-POSTing `add` with the same uid
 *    upserts the definition in place (same `subscriptionUid`, mutated fields) —
 *    the observed update path.
 *  - The singular `GET /Marti/api/subscription/{uid}` resolves the *runtime*
 *    connection (keyed by the `Anonymous_<uid>` clientUid), not the static
 *    definition, so READ is done via `subscriptions/all` filtered by
 *    `subscriptionUid`.
 */
export class SubscriptionApi {
  private readonly base = '/Marti/api/subscriptions';
  constructor(private readonly api: ApiClient) {}

  /** CREATE / UPDATE (upsert) a static subscription by uid -> 201, ApiResponse<SubscriptionInfo>. */
  add = (
    uid: string,
    opts: { protocol?: string; subaddr?: string; subport?: string; xpath?: string; filterGroups?: string } = {},
  ): Promise<APIResponse> =>
    this.api.post(`${this.base}/add`, {
      uid,
      protocol: opts.protocol ?? 'udp',
      subaddr: opts.subaddr ?? '239.5.6.7',
      subport: opts.subport ?? '6789',
      // Required by the server even when unused (see class note): empty is valid.
      xpath: opts.xpath ?? '',
      filterGroups: opts.filterGroups ?? '',
    });

  /** READ: list every subscription (admin sees all) -> 200, ApiResponse<SubscriptionInfo[]>. */
  list = (): Promise<APIResponse> => this.api.get(`${this.base}/all`);

  /** DELETE a static subscription by uid -> 200 (deleted) / 400 (not found). */
  remove = (uid: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/delete/${encodeURIComponent(uid)}`);
}
