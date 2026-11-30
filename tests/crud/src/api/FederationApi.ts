/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * A federation outgoing connection (`Federation$FederationOutgoing`). The
 * `displayName` is the resource identity used by the `/{name}` read/delete
 * routes; the server validates it against `^[A-Za-z0-9_\s]+$` (max 30 chars),
 * so names may only contain letters, digits, underscores and spaces.
 */
export interface FederationOutgoing {
  displayName: string;
  address: string;
  port: number;
  enabled?: boolean;
  protocolVersion?: number;
  reconnectInterval?: number;
  maxRetries?: number;
  unlimitedRetries?: boolean;
  useToken?: boolean;
  tls?: boolean;
}

/**
 * Resource client for the Federation API's outgoing-connection surface — the one
 * fully self-contained CRUD lifecycle in the `federation-api` tag (the rest of
 * the tag manages federate certificates, CA groups and live peer connections,
 * which need an external federate or PKI material to exercise). The lifecycle
 * recovered from the running server is:
 *   CREATE  POST   /Marti/api/outgoingconnections          (FederationOutgoing)      -> 200 (data = echo)
 *   READ    GET    /Marti/api/outgoingconnections/{name}                             -> 200 (data = connection)
 *   LIST    GET    /Marti/api/outgoingconnections                                    -> 200 (data = summaries[])
 *   UPDATE  PUT    /Marti/api/outgoingconnections          ({ original, update })    -> 200 (data = update echo)
 *   DELETE  DELETE /Marti/api/outgoingconnections/{name}                             -> 200 (data = true)
 *   (read after delete -> 200 with no `data` field; the connection is simply gone)
 */
export class FederationApi {
  private readonly base = '/Marti/api/outgoingconnections';
  constructor(private readonly api: ApiClient) {}

  /** List every outgoing connection (`ApiResponse<OutgoingConnectionSummary[]>`). */
  list = (): Promise<APIResponse> => this.api.get(this.base);

  /** Create an outgoing connection from a full `FederationOutgoing` body. */
  create = (connection: FederationOutgoing): Promise<APIResponse> => this.api.post(this.base, connection);

  /** Read a single outgoing connection by its display name. */
  get = (name: string): Promise<APIResponse> => this.api.get(`${this.base}/${encodeURIComponent(name)}`);

  /**
   * Update an outgoing connection. The server takes a map keyed `original`/`update`:
   * `original` identifies the connection to replace, `update` is the new value.
   */
  update = (original: FederationOutgoing, update: FederationOutgoing): Promise<APIResponse> =>
    this.api.put(this.base, { original, update });

  /** Delete an outgoing connection by its display name (`ApiResponse<Boolean>`). */
  remove = (name: string): Promise<APIResponse> => this.api.delete(`${this.base}/${encodeURIComponent(name)}`);

  /**
   * Live status of a connection, from a separate route to the resource itself:
   * `/Marti/api/outgoingconnectionstatus/{name}`. The payload is a ConnectionStatus
   * carrying the runtime connectionId and nodeId, which the resource body does not.
   * Answers 404 for a name the server does not know.
   */
  status = (name: string): Promise<APIResponse> =>
    this.api.get(`/Marti/api/outgoingconnectionstatus/${encodeURIComponent(name)}`);

  /**
   * Enable or disable a connection without rewriting it, which is what the console's
   * toggle does. The new state arrives as a query parameter rather than a body, and
   * the change is observable on the connection resource as `enabled`.
   */
  setStatus = (name: string, enabled: boolean): Promise<APIResponse> =>
    this.api.post(`/Marti/api/outgoingconnectionstatus/${encodeURIComponent(name)}`, undefined, {
      newStatus: enabled,
    });
}
