/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * A CoreConfig input definition. Field names mirror the `input` complexType in
 * CoreConfig.xsd, which is what the server serialises back.
 */
export interface Input {
  name: string;
  protocol: 'tls' | 'tcp' | 'udp' | 'mcast' | 'stcp' | 'quic';
  port: number;
  /** Connectionless protocols must be ANONYMOUS - see the class docs below. */
  auth?: 'ANONYMOUS' | 'X_509' | 'LDAP' | 'FILE';
  authRequired?: boolean;
  /** Multicast group address; only meaningful for the mcast protocol. */
  group?: string;
  iface?: string;
  archive?: boolean;
  archiveOnly?: boolean;
  anongroup?: boolean;
  federated?: boolean;
  federateOnly?: boolean;
  coreVersion?: number;
  /** Group names attached to traffic arriving on this input (guide sections 9.4 and 15). */
  filtergroup?: string[];
}

/** The server wraps every response in a small envelope. */
export interface InputEnvelope<T> {
  version: string;
  type: string;
  data: T;
  messages?: string[];
}

/** List entries carry runtime metrics alongside the definition. */
export interface InputMetric {
  id: string;
  input: Input;
}

/**
 * Resource client for the input definitions API - the ports TAK Server listens on.
 *
 * Two contract details were recovered from a live 5.7-RELEASE-43 server and are not
 * obvious from the OpenAPI document:
 *
 *   1. UPDATE addresses the input by **name**, not by the `id` that LIST returns,
 *      even though the specification labels the path parameter `{id}`. Passing the
 *      metric id yields 400 "The specified connection does not exist!".
 *   2. CREATE rejects tcp, udp and mcast inputs unless `auth` is ANONYMOUS, with
 *      400 and the message "If Protocol is set to TCP, UDP or Multicast, then
 *      Authentication Type should be Anonymous."
 *
 *   CREATE  POST   /Marti/api/inputs           -> 200 (400 on validation failure)
 *   LIST    GET    /Marti/api/inputs           -> 200 {data:[{id,input}]}
 *   READ    GET    /Marti/api/inputs/{name}    -> 200 {data:{id,input}}
 *   UPDATE  PUT    /Marti/api/inputs/{name}    -> 200
 *   REMOVE  DELETE /Marti/api/inputs/{name}    -> 200
 */
export class InputsApi {
  private readonly base = '/Marti/api/inputs';
  constructor(private readonly api: ApiClient) {}

  create = (input: Input): Promise<APIResponse> => this.api.post(this.base, input);

  list = (): Promise<APIResponse> => this.api.get(this.base);

  read = (name: string): Promise<APIResponse> => this.api.get(`${this.base}/${encodeURIComponent(name)}`);

  /** Addresses the input by name; the metric id from list() is not accepted here. */
  update = (name: string, input: Input): Promise<APIResponse> =>
    this.api.put(`${this.base}/${encodeURIComponent(name)}`, input);

  remove = (name: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/${encodeURIComponent(name)}`);

  /** Names currently defined on the server. */
  async names(): Promise<string[]> {
    const response = await this.list();
    const body = (await response.json()) as InputEnvelope<InputMetric[]>;
    return (body.data ?? []).map(entry => entry.input.name);
  }

  /** A single definition, or undefined when the server does not know the name. */
  async definition(name: string): Promise<Input | undefined> {
    const response = await this.read(name);
    if (response.status() !== 200) return undefined;
    const body = (await response.json()) as InputEnvelope<InputMetric>;
    return body.data?.input;
  }
}
