/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * The device-profile bean as the server serializes it (tag `profile-admin-api`,
 * schema `Profile`). Every field was observed on the live server: a freshly
 * created profile comes back `active:true, applyOnEnrollment:true,
 * applyOnConnect:false, type:"Enrollment", tool:null, groups:[]`, with a
 * server-assigned numeric `id`.
 */
export interface DeviceProfile {
  id: number;
  name: string;
  active: boolean;
  applyOnEnrollment: boolean;
  applyOnConnect: boolean;
  type: string;
  updated?: number;
  tool: string | null;
  groups: string[];
}

/**
 * Resource client for the Device Profile admin API (`profile-admin-api`). Models
 * the create→read→update→delete lifecycle recovered from the running server:
 *   CREATE  POST   /Marti/api/device/profile/{name}          -> 201 (empty body)
 *   READ    GET    /Marti/api/device/profile/{name}          -> 200 {data:{...}}
 *   LIST    GET    /Marti/api/device/profile                 -> 200 {data:[...]}
 *   UPDATE  PUT    /Marti/api/device/profile/{name}  (Profile json) -> 200
 *   DELETE  DELETE /Marti/api/device/profile/{id}    (numeric id)   -> 200
 *   (read after delete -> 404 Not Found)
 *
 * Note the asymmetry recovered from the live surface: create/read/update key off
 * the string `name`, but delete keys off the server-assigned numeric `id`, so a
 * caller must read the profile back to learn the id before deleting it.
 */
export class DeviceProfileApi {
  private readonly base = '/Marti/api/device/profile';
  constructor(private readonly api: ApiClient) {}

  /** List every device profile (envelope `{ data: DeviceProfile[] }`). */
  list = (): Promise<APIResponse> => this.api.get(this.base);

  /**
   * Create a profile by name. The server assigns the id and the default flags;
   * the optional `group` query parameter (not exercised by the CRUD journey) is
   * omitted so the profile is created ungrouped.
   */
  create = (name: string): Promise<APIResponse> =>
    this.api.post(`${this.base}/${encodeURIComponent(name)}`);

  /** Read a single profile by name (envelope `{ data: DeviceProfile }`). */
  get = (name: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/${encodeURIComponent(name)}`);

  /** Replace a profile by name with a full `Profile` body. */
  update = (name: string, profile: DeviceProfile): Promise<APIResponse> =>
    this.api.put(`${this.base}/${encodeURIComponent(name)}`, profile);

  /** Delete a profile by its server-assigned numeric id. */
  remove = (id: number): Promise<APIResponse> =>
    this.api.delete(`${this.base}/${id}`);

  /**
   * What a device is handed when it connects, as opposed to when it enrolls. 204 when
   * no profile applies, which is the default - the endpoint reports emptiness rather
   * than absence.
   */
  onConnection = (clientUid: string, syncSecago = 0): Promise<APIResponse> =>
    this.api.get('/Marti/api/device/profile/connection', {
      clientUid,
      syncSecago: String(syncSecago),
    });

  /** Directory names available across profiles. Takes no parameters. */
  directories = (): Promise<APIResponse> =>
    this.api.get('/Marti/api/device/profile/directories');

  /** The profile package for one named tool. */
  forTool = (toolName: string, clientUid: string, syncSecago = 0): Promise<APIResponse> =>
    this.api.get(`/Marti/api/device/profile/tool/${encodeURIComponent(toolName)}`, {
      clientUid,
      syncSecago: String(syncSecago),
    });

  /** One file out of a named tool's profile package. */
  toolFile = (
    toolName: string,
    relativePath: string,
    clientUid: string,
  ): Promise<APIResponse> =>
    this.api.get(`/Marti/api/device/profile/tool/${encodeURIComponent(toolName)}/file`, {
      relativePath,
      clientUid,
    });
}
