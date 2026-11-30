/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * Missions addressed by GUID rather than by name.
 *
 * TAK exposes most of the mission surface twice: once under /missions/{name} and once
 * under /missions/guid/{guid}. They are separately routed rather than aliases, so a
 * change to one does not necessarily reach the other, and the name-addressed half was
 * the only one covered.
 *
 * Two responses here do not follow the usual envelope and are asserted as they are:
 * /contacts returns a bare array, and /cot and /kml return XML.
 */
export class MissionGuidApi {
  private readonly base = '/Marti/api/missions';
  constructor(private readonly api: ApiClient) {}

  private guidPath(guid: string, suffix = ''): string {
    return `${this.base}/guid/${encodeURIComponent(guid)}${suffix}`;
  }

  read = (guid: string): Promise<APIResponse> => this.api.get(this.guidPath(guid));

  changes = (guid: string): Promise<APIResponse> => this.api.get(this.guidPath(guid, '/changes'));

  /** Returns XML rather than the JSON envelope. */
  cot = (guid: string): Promise<APIResponse> => this.api.get(this.guidPath(guid, '/cot'));

  /** Returns XML rather than the JSON envelope. */
  kml = (guid: string): Promise<APIResponse> => this.api.get(this.guidPath(guid, '/kml'));

  /** Returns a bare array, not the versioned envelope the siblings use. */
  contacts = (guid: string): Promise<APIResponse> => this.api.get(this.guidPath(guid, '/contacts'));

  subscriptions = (guid: string): Promise<APIResponse> =>
    this.api.get(this.guidPath(guid, '/subscriptions'));

  subscriptionRoles = (guid: string): Promise<APIResponse> =>
    this.api.get(this.guidPath(guid, '/subscriptions/roles'));

  invitations = (guid: string): Promise<APIResponse> =>
    this.api.get(this.guidPath(guid, '/invitations'));

  role = (guid: string): Promise<APIResponse> => this.api.get(this.guidPath(guid, '/role'));

  layers = (guid: string): Promise<APIResponse> => this.api.get(this.guidPath(guid, '/layers'));

  /** 404 with a structured body when the mission has no children, not an empty list. */
  children = (guid: string): Promise<APIResponse> => this.api.get(this.guidPath(guid, '/children'));

  setExpiration = (guid: string, expiration: number): Promise<APIResponse> =>
    this.api.put(this.guidPath(guid, '/expiration'), undefined, {
      expiration: String(expiration),
    });

  setPassword = (guid: string, password: string, creatorUid: string): Promise<APIResponse> =>
    this.api.put(this.guidPath(guid, '/password'), undefined, { password, creatorUid });

  clearPassword = (guid: string, creatorUid: string): Promise<APIResponse> =>
    this.api.delete(this.guidPath(guid, '/password'), { creatorUid });

  /** Aggregates across every mission, addressed without a guid. */
  allInvitations = (): Promise<APIResponse> => this.api.get(`${this.base}/all/invitations`);
  allLogs = (): Promise<APIResponse> => this.api.get(`${this.base}/all/logs`);
  allSubscriptions = (): Promise<APIResponse> => this.api.get(`${this.base}/all/subscriptions`);
  allSubscriptionGuids = (): Promise<APIResponse> =>
    this.api.get(`${this.base}/all/subscriptions/guid`);

  /** Mission log entries, which are addressed by mission name rather than guid. */
  addLogEntry = (
    content: string,
    creatorUid: string,
    missionNames: string[],
  ): Promise<APIResponse> =>
    this.api.post(`${this.base}/logs/entries`, { content, creatorUid, missionNames });

  logEntry = (id: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/logs/entries/${encodeURIComponent(id)}`);

  removeLogEntry = (id: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/logs/entries/${encodeURIComponent(id)}`);
}
