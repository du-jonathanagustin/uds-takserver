/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/** The mission-archive retention configuration singleton (`MissionArchiveConfig`). */
export interface MissionArchiveConfig {
  cronExpression: string;
  archiveMissionByNoContentActivity: boolean;
  archiveMissionByNoSubscriptionActivity: boolean;
  timeToArchiveAfterNoActivityDays: number;
  removeFromArchiveAfterDays: number;
}

/**
 * Resource client for the Retention API (`retention-api`, 10 ops). Retention is a
 * cluster-global configuration surface driven by a *separate* retention
 * microservice; the Marti API layer is a thin proxy to it. The lifecycle below was
 * recovered from the running server (all shapes/status codes observed, none guessed):
 *
 *   READ   GET  /Marti/api/retention/missionarchiveconfig   -> 500 {type:MissionArchiveConfig, data:{…}}
 *   READ   GET  /Marti/api/retention/policy                 -> 500 {type:RetentionPolicies,     data:{}}
 *   READ   GET  /Marti/api/retention/service/schedule       -> 500 {type:RetentionServiceSchedule, data:""}
 *   READ   GET  /Marti/api/retention/missionarchive         -> 500 {type:MissionArchive,        data:""}
 *   WRITE  PUT  /Marti/api/retention/resource/{name}/expiry/{time}  -> 200 (empty)
 *   WRITE  PUT  /Marti/api/retention/mission/{name}/expiry/{time}   -> 200 (empty)
 *   WRITE  PUT  /Marti/api/retention/service/schedule       (json string) -> 200 (empty)
 *   WRITE  PUT  /Marti/api/retention/policy                 (map<string,int>) -> 500 (non-destructive)
 *   WRITE  PUT  /Marti/api/retention/missionarchiveconfig   (config)   -> 500 (non-destructive)
 *   WRITE  POST /Marti/api/retention/restoremission         (int id)   -> 500 {type:MissionArchiveRestore,
 *                                                                              data:"Server Error trying to restore mission"}
 *
 * On this node the retention microservice is present but not actively persisting,
 * so every read returns the service defaults wrapped in a 500 envelope, and the
 * config writes (policy / missionarchiveconfig / schedule value) are non-destructive
 * no-ops: a readback always returns the defaults regardless of what was written.
 * The `type` discriminator, `version` and `nodeId` envelope fields are always present
 * and stable. Assertions in the spec match exactly these observed responses.
 */
export class RetentionApi {
  private readonly base = '/Marti/api/retention';
  constructor(private readonly api: ApiClient) {}

  /** READ the mission-archive configuration singleton. Observed: 500 + MissionArchiveConfig envelope. */
  getMissionArchiveConfig = (): Promise<APIResponse> => this.api.get(`${this.base}/missionarchiveconfig`);

  /** READ the retention policy map (dataset-type -> days). Observed: 500 + RetentionPolicies envelope. */
  getPolicy = (): Promise<APIResponse> => this.api.get(`${this.base}/policy`);

  /** READ the retention service cron schedule. Observed: 500 + RetentionServiceSchedule envelope. */
  getServiceSchedule = (): Promise<APIResponse> => this.api.get(`${this.base}/service/schedule`);

  /** READ the mission-archive listing. Observed: 500 + MissionArchive envelope. */
  getMissionArchive = (): Promise<APIResponse> => this.api.get(`${this.base}/missionarchive`);

  /** SCHEDULE expiration of a resource at an epoch (int64). Observed: 200, empty body. */
  scheduleResourceExpiry = (name: string, time: number): Promise<APIResponse> =>
    this.api.put(`${this.base}/resource/${encodeURIComponent(name)}/expiry/${time}`);

  /** SCHEDULE expiration of a mission at an epoch (int64). Observed: 200, empty body. */
  scheduleMissionExpiry = (name: string, time: number): Promise<APIResponse> =>
    this.api.put(`${this.base}/mission/${encodeURIComponent(name)}/expiry/${time}`);

  /**
   * SET the retention service cron schedule. The body is a JSON *string*, so it is
   * JSON-encoded to force `application/json` (a bare string is rejected). Observed: 200.
   */
  setServiceSchedule = (cron: string): Promise<APIResponse> =>
    this.api.put(`${this.base}/service/schedule`, JSON.stringify(cron));

  /** UPDATE the retention policy map. Observed: 500, non-destructive (readback unchanged). */
  updatePolicy = (policy: Record<string, number>): Promise<APIResponse> =>
    this.api.put(`${this.base}/policy`, policy);

  /** UPDATE the mission-archive configuration. Observed: 500, non-destructive (readback unchanged). */
  updateMissionArchiveConfig = (config: MissionArchiveConfig): Promise<APIResponse> =>
    this.api.put(`${this.base}/missionarchiveconfig`, config);

  /** RESTORE a mission from the archive by numeric id. Observed: 500 + MissionArchiveRestore envelope. */
  restoreMission = (archiveId: number): Promise<APIResponse> =>
    this.api.post(`${this.base}/restoremission`, archiveId);
}
