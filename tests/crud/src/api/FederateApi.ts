/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/** A group attached to a federate, with the direction it applies to. */
export interface FederateGroup {
  federateId: string;
  group: string;
  direction: 'INBOUND' | 'OUTBOUND' | 'BOTH';
}

/**
 * Which missions federate over a connection. `missionFederateDefault` decides the
 * behaviour for anything not named in `missions`.
 */
export interface FederateMissionSettings {
  missionFederateDefault: boolean;
  missions: unknown[];
}

/**
 * Resource client for the federate-scoped configuration in section 12 of the
 * Configuration Guide - the settings attached to an individual federate rather
 * than to a CA (see FederateCaApi for those).
 *
 * These endpoints answer for a federate id the server has never seen, returning an
 * empty projection rather than 404, so they can be exercised without a live peer.
 *
 *   GROUPS MAP  GET    /Marti/api/federategroupsmap/{federateId}                  -> {}
 *   MAP GROUP   POST   /Marti/api/federategroups                (FederateGroup)   -> 200
 *   GROUP CFG   POST   /Marti/api/federategroupconfig           (no body)         -> 200
 *   MISSIONS    PUT    /Marti/api/federatemissions/{federateId} (FederateMissionSettings)
 *   HOP LIMITS  GET    /Marti/api/federate-outbound-groups-hop-limit/{federateId} -> []
 *   DROP HOP    DELETE /Marti/api/federate-outbound-groups-hop-limit/{federateId}?group=
 *
 * The POST that sets a hop limit is deliberately absent: it answers 500 for every
 * body shape the schema admits - a map of group to limit, a map of group to object,
 * and the flat {group, hopLimit} form - and the server logs nothing. Asserting an
 * expectation would encode a contract that has not been established.
 */
export class FederateApi {
  private readonly base = '/Marti/api';
  constructor(private readonly api: ApiClient) {}

  groupsMap = (federateId: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/federategroupsmap/${encodeURIComponent(federateId)}`);

  mapGroup = (association: FederateGroup): Promise<APIResponse> =>
    this.api.post(`${this.base}/federategroups`, association);

  groupConfig = (): Promise<APIResponse> => this.api.post(`${this.base}/federategroupconfig`);

  setMissions = (federateId: string, settings: FederateMissionSettings): Promise<APIResponse> =>
    this.api.put(`${this.base}/federatemissions/${encodeURIComponent(federateId)}`, settings);

  hopLimits = (federateId: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/federate-outbound-groups-hop-limit/${encodeURIComponent(federateId)}`);

  removeHopLimit = (federateId: string, group: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/federate-outbound-groups-hop-limit/${encodeURIComponent(federateId)}`, {
      group,
    });
}
