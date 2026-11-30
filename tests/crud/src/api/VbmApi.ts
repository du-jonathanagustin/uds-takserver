/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * VBM configuration as the server reports it.
 *
 * The field names differ from the CoreConfig attributes they back:
 *   vbmEnabled   <- vbm/@enabled
 *   chatDisabled <- vbm/@disableChatSharing
 *   sadisabled   <- vbm/@disableSASharing
 *
 * `sadisabled` defaults to true and the other two to false, matching the defaults
 * declared on the vbm element in CoreConfig.xsd.
 */
export interface VbmConfig {
  vbmEnabled: boolean;
  chatDisabled: boolean;
  sadisabled: boolean;
  ismStrictEnforcing?: boolean;
}

/**
 * Resource client for the VBM configuration surface behind the admin page the
 * Configuration Guide documents. The guide is explicit that the two sharing
 * toggles only take effect while VBM itself is enabled.
 *
 *   READ  GET  /vbm/api/config  -> VbmConfig
 *   WRITE POST /vbm/api/config  -> 200, the posted document becomes current
 */
export class VbmApi {
  private readonly base = '/vbm/api/config';
  constructor(private readonly api: ApiClient) {}

  read = (): Promise<APIResponse> => this.api.get(this.base);

  write = (config: VbmConfig): Promise<APIResponse> => this.api.post(this.base, config);

  async config(): Promise<VbmConfig> {
    return (await (await this.read()).json()) as VbmConfig;
  }
}
