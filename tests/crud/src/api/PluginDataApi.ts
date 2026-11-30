/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * Resource client for the Plugin Data API (OpenAPI tag "plugin-data-api",
 * resource "PluginData").
 *
 * This surface is NOT stored CRUD on the server — the server keeps no PluginData
 * records of its own. Every call is a one-shot message forwarded to an
 * out-of-process TAK plugin (identified by `{name}`) through the PluginManager
 * process. The lifecycle below was recovered live against the running server
 * (:8446, admin bearer) with NO plugin loaded:
 *   SUBMIT (create/write)  PUT    /Marti/api/plugins/{name}/submit         -> 200 PluginInfo (fire-and-forget, always accepted)
 *   REQUEST (read)         GET    /Marti/api/plugins/{name}/submit         -> 500 (no plugin to answer)
 *   UPDATE                 POST   /Marti/api/plugins/{name}/submit         -> 400 (PluginManager process not running)
 *   DELETE                 DELETE /Marti/api/plugins/{name}/submit         -> 400 (PluginManager process not running)
 *   SUBMIT-WITH-RESULT     PUT    /Marti/api/plugins/{name}/submit/result  -> 500 (plugin returned no result)
 *
 * `{name}` is the target plugin id. The query string is the plugin's argument
 * map (OpenAPI `arg1`, `additionalProperties: string`). The request body is the
 * payload bytes (OpenAPI `format: byte`); a JS string is sent as the raw body.
 *
 * Only SUBMIT completes end-to-end without a live plugin. The read/update/delete
 * round-trips require a running plugin jar + the PluginManager process (an
 * external dependency, out of scope on a bare server) — the spec pins those to
 * their observed failure contract rather than asserting a fictional round-trip.
 */
export class PluginDataApi {
  private readonly base = '/Marti/api/plugins';
  constructor(private readonly api: ApiClient) {}

  private submitPath = (name: string): string => `${this.base}/${encodeURIComponent(name)}/submit`;

  /** SUBMIT — forward a payload to the plugin (create/write). Returns 200 + PluginInfo. */
  submit = (name: string, payload: string, args: Record<string, string> = {}): Promise<APIResponse> =>
    this.api.put(this.submitPath(name), payload, args);

  /** SUBMIT-WITH-RESULT — forward a payload and wait for the plugin's synchronous result. */
  submitWithResult = (name: string, payload: string, args: Record<string, string> = {}): Promise<APIResponse> =>
    this.api.put(`${this.submitPath(name)}/result`, payload, args);

  /** REQUEST — read data back from the plugin. */
  request = (name: string, args: Record<string, string> = {}): Promise<APIResponse> =>
    this.api.get(this.submitPath(name), args);

  /** UPDATE — update data held by the plugin. */
  update = (name: string, payload: string, args: Record<string, string> = {}): Promise<APIResponse> =>
    this.api.post(this.submitPath(name), payload, args);

  /** DELETE — remove data from the plugin. */
  remove = (name: string, args: Record<string, string> = {}): Promise<APIResponse> =>
    this.api.delete(this.submitPath(name), args);
}
