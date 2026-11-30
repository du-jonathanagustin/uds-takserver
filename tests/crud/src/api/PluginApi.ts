/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * Resource client for the plugin information surface.
 *
 * The status these endpoints report tracks whether the plugin manager is running,
 * not whether the call succeeded: with the manager up they answer 200, and with it
 * down they answer 500 while still returning the well-formed envelope - the listing
 * with its (empty) plugin array, the toggles with the boolean they were given. See
 * plugins.spec.ts for the experiment that established it.
 *
 *   LIST     GET  /Marti/api/plugins/info/all
 *   START    POST /Marti/api/plugins/info/started?name=&status=
 *   START ALL POST /Marti/api/plugins/info/all/started?status=
 *   ENABLE   POST /Marti/api/plugins/info/enabled?name=&status=
 *   ARCHIVE  POST /Marti/api/plugins/info/archive?name=&archiveEnabled=
 *
 * Note the archive toggle names its flag `archiveEnabled` where the others use
 * `status`; sending `status` there is a 400.
 */
export class PluginApi {
  private readonly base = '/Marti/api/plugins/info';
  constructor(private readonly api: ApiClient) {}

  /** Every plugin the server knows about, loaded or not. */
  list = (): Promise<APIResponse> => this.api.get(`${this.base}/all`);

  /** Start or stop one plugin by name. */
  setStarted = (name: string, status: boolean): Promise<APIResponse> =>
    this.api.post(`${this.base}/started`, undefined, { name, status: String(status) });

  /** Start or stop every plugin at once. */
  setAllStarted = (status: boolean): Promise<APIResponse> =>
    this.api.post(`${this.base}/all/started`, undefined, { status: String(status) });

  /** Enable or disable one plugin by name. */
  setEnabled = (name: string, status: boolean): Promise<APIResponse> =>
    this.api.post(`${this.base}/enabled`, undefined, { name, status: String(status) });

  /** Turn archiving on or off for one plugin. */
  setArchiveEnabled = (name: string, archiveEnabled: boolean): Promise<APIResponse> =>
    this.api.post(`${this.base}/archive`, undefined, {
      name,
      archiveEnabled: String(archiveEnabled),
    });
}
