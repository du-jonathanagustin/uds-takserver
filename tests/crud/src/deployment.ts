/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { ApiClient } from './api/ApiClient.js';

let cached: Promise<boolean> | undefined;

/**
 * True when the server runs in TAK's cluster mode, which the deployed package
 * does and a standalone server does not.
 *
 * A node in cluster mode appends its Ignite node UUID to the 32-character
 * server id (DistributedServerInfo), so the id's length tells the two apart.
 *
 * Cluster mode changes four things the journeys touch, each read from the
 * 5.7-RELEASE-14 source:
 *
 * - A call for a client UID that is not connected waits about nine seconds
 *   for the client's messaging node and then fails
 *   (SubscriptionManagerProxyHandler). Subscribing such a UID to a mission by
 *   name makes two of those calls and answers 500, with the subscription row
 *   written. The route by guid makes the same calls, logs the failure and
 *   answers 201.
 * - Unsubscribing such a UID answers 200 and removes nothing: the removal
 *   runs in a callback that never fires (MissionServiceDefaultImpl).
 * - The subscription list is read from a cache that cluster mode fills in
 *   batches, every `cluster@metricsIntervalSeconds`, 60 by default
 *   (IgniteCacheHolder).
 * - A streaming data feed is not saved to CoreConfig when it is created, so
 *   an update cannot find it and answers 500 (SubmissionApi, SubmissionService).
 */
export function clusterMode(api: ApiClient): Promise<boolean> {
  cached ??= api.get('/Marti/api/node/id').then(async res => (await res.text()).trim().length > 32);
  return cached;
}
