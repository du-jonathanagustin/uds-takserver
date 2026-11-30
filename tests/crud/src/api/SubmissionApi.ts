/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/** Minimal Input configuration accepted by the Submission (data-input) API. */
export interface InputConfig {
  /** Input name — must be alphanumeric/underscore (the server rejects hyphens). */
  name: string;
  /** Transport protocol, e.g. 'tcp'. */
  protocol: string;
  /** Listener port. */
  port: number;
  /** Auth mode; defaults to 'ANONYMOUS'. */
  auth?: string;
  /** Whether messages on this input are archived. */
  archive?: boolean;
  /** Whether the input joins the anon group; defaults to true. */
  anongroup?: boolean;
  /** TAK core version; defaults to 2. */
  coreVersion?: number;
}

/**
 * Resource client for the Submission API ("submission-api" tag) — the data-ingest
 * inputs a TAK Server listens on. Models the create→read→update→delete lifecycle
 * recovered from the running server:
 *   CREATE  POST   /Marti/api/inputs           (json Input)  -> 200  (data = persisted Input)
 *   READ    GET    /Marti/api/inputs/{name}                  -> 200  (data = InputMetric, Input under data.input)
 *   LIST    GET    /Marti/api/inputs                         -> 200  (data = InputMetric[])
 *   UPDATE  PUT    /Marti/api/inputs/{name}     (json Input) -> 200  (data = ConnectionModifyResult)
 *   DELETE  DELETE /Marti/api/inputs/{name}                  -> 200  (data = Input, absent on success)
 *   (read after delete -> 200 with an absent `data` field: the input is gone)
 */
export class SubmissionApi {
  private readonly base = '/Marti/api/inputs';
  constructor(private readonly api: ApiClient) {}

  /** All inputs the server knows about, wrapped as InputMetric records. */
  list = (): Promise<APIResponse> => this.api.get(this.base);

  /** Register a new data input. Returns 200 with the persisted Input under `data`. */
  create = (input: InputConfig): Promise<APIResponse> =>
    this.api.post(this.base, { auth: 'ANONYMOUS', archive: true, anongroup: true, coreVersion: 2, ...input });

  /** Read a single input's metric; the Input itself lives under `data.input`. */
  get = (name: string): Promise<APIResponse> => this.api.get(`${this.base}/${encodeURIComponent(name)}`);

  /** Modify an existing input; returns a ConnectionModifyResult under `data`. */
  update = (name: string, input: InputConfig): Promise<APIResponse> =>
    this.api.put(`${this.base}/${encodeURIComponent(name)}`, {
      auth: 'ANONYMOUS',
      anongroup: true,
      coreVersion: 2,
      ...input,
    });

  /** Remove an input. Returns 200; afterwards a read reports the input gone. */
  remove = (name: string): Promise<APIResponse> => this.api.delete(`${this.base}/${encodeURIComponent(name)}`);
}
