/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * A CA in the federation trust store.
 *
 * Note the field name: the server serialises `fingerPrint` with a capital P.
 * Reading `fingerprint` yields undefined and every subsequent call 404s or 400s
 * with no useful message, so the spelling matters.
 */
export interface FederateCertificate {
  fingerPrint: string;
  issuerDN: string;
  subjectDN: string;
  serialNumber?: number;
  maxHops?: number;
  allowTokenAuth?: boolean;
  tokenAuthDuration?: number;
}

/** A group mapped onto a federate CA, with the direction it applies to. */
export interface FederateCaGroup {
  caId: string;
  group: string;
  direction: 'INBOUND' | 'OUTBOUND' | 'BOTH';
}

/**
 * Resource client for the federate CA surfaces in section 12 of the Configuration
 * Guide: the uploaded federate certificates (12.3), the federated group mapping
 * (12.5), and the hop limit applied to a CA.
 *
 *   CERTS   GET    /Marti/api/federatecertificates            -> [FederateCertificate]
 *   MAP     POST   /Marti/api/federatecagroups                (FederateCaGroup)
 *   READ    GET    /Marti/api/federatecagroups/{caId}         -> [FederateCaGroup]
 *   UNMAP   DELETE /Marti/api/federatecagroups/{caId}?group=&direction=
 *   HOPS    POST   /Marti/api/federatecahops                  ({caId, maxHops})
 *
 * `POST /Marti/api/federatecatokenauth` is deliberately absent: it answers 500 for
 * every documented body shape on 5.7-RELEASE-43, and guessing at an expectation
 * would encode a contract that has not been established.
 */
export class FederateCaApi {
  private readonly base = '/Marti/api';
  constructor(private readonly api: ApiClient) {}

  certificates = (): Promise<APIResponse> => this.api.get(`${this.base}/federatecertificates`);

  mapGroup = (association: FederateCaGroup): Promise<APIResponse> =>
    this.api.post(`${this.base}/federatecagroups`, association);

  groupsForCa = (caId: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/federatecagroups/${encodeURIComponent(caId)}`);

  unmapGroup = (caId: string, group: string, direction: FederateCaGroup['direction']): Promise<APIResponse> =>
    this.api.delete(`${this.base}/federatecagroups/${encodeURIComponent(caId)}`, { group, direction });

  setMaxHops = (caId: string, maxHops: number): Promise<APIResponse> =>
    this.api.post(`${this.base}/federatecahops`, { caId, maxHops });

  /** The trust store contents, unwrapped from the server's envelope. */
  async trustedCas(): Promise<FederateCertificate[]> {
    const body = (await (await this.certificates()).json()) as { data: FederateCertificate[] };
    return body.data ?? [];
  }

  /** Group mappings currently attached to a CA. */
  async mappings(caId: string): Promise<FederateCaGroup[]> {
    const body = (await (await this.groupsForCa(caId)).json()) as { data: FederateCaGroup[] };
    return body.data ?? [];
  }
}
