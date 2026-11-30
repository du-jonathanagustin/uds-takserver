/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { crc32 } from 'node:zlib';
import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * The attributes of a CI-TRAP `<report>` document. Every value ends up on the
 * `report` element as an XML attribute; the server unmarshals it (JAXB) and
 * persists it to the `ci_trap` table. Only a handful are load-bearing, learned
 * from the live server:
 *   - `dateTime` MUST match the CoT `Timestamp` regex `^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{0,6}Z$`
 *     AND be parseable as `yyyy-MM-dd'T'HH:mm:ss.SSS` — i.e. `...T..:..:..000Z`.
 *   - `location` MUST be valid WKT (e.g. `POINT(lon lat)`); it is fed to PostGIS
 *     `ST_GeomFromText`.
 *   - `type`, `eventScale`, `importance` must be `MartiSafeString`s when present.
 */
export interface CiTrapReportFields {
  type?: string;
  title?: string;
  userCallsign?: string;
  userDescription?: string;
  dateTime?: string;
  dateTimeDescription?: string;
  location?: string;
  locationDescription?: string;
  eventScale?: string;
  importance?: string;
}

/** Optional query filters for the CI-TRAP search endpoint (all `MartiSafeString`). */
export interface CiTrapSearchParams {
  keywords?: string;
  bbox?: string;
  startTime?: string;
  endTime?: string;
  maxReportCount?: string;
  type?: string;
  callsign?: string;
}

/** Field defaults that produce a valid, persistable report on the live server. */
const DEFAULT_FIELDS: Required<CiTrapReportFields> = {
  type: 'a-h-G',
  title: 'e2e citrap report',
  userCallsign: 'E2E',
  userDescription: 'e2e test report',
  dateTime: '2026-01-01T00:00:00.000Z',
  dateTimeDescription: 'e2e',
  location: 'POINT(-122.4 37.7)',
  locationDescription: 'e2e area',
  eventScale: 'minor',
  importance: 'low',
};

const escapeXml = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Resource client for the CI-TRAP Report API (tag `ci-trap-report-api`). A
 * CI-TRAP report is not posted as JSON — it is a *mission package*: a ZIP whose
 * `.xml` entry contains a `<report>` element. The lifecycle recovered from the
 * running server (verified end-to-end with a bearer token):
 *   CREATE  POST   /Marti/api/citrap?clientUid            (zip MP body) -> 201 {"id":...} + Location
 *   READ    GET    /Marti/api/citrap/{id}?clientUid       (default Accept -> zip) -> 200
 *   LIST    GET    /Marti/api/citrap                       (JSON array of reports) -> 200
 *   UPDATE  PUT    /Marti/api/citrap/{id}?clientUid        (full zip MP body) -> 200
 *   DELETE  DELETE /Marti/api/citrap/{id}?clientUid        -> 200
 *   (read after delete -> 404; delete after delete -> 410 Gone)
 *
 * The `postReport`/`putReport` bodies are `@RequestBody byte[]`, so a `Buffer`
 * body (sent as `application/octet-stream`) binds directly; PUT reuses the
 * "full mission package" branch (any non-`application/xml` content type).
 */
export class CiTrapReportApi {
  private readonly base = '/Marti/api/citrap';
  constructor(private readonly api: ApiClient) {}

  /** Render the `<report>` XML document for the given id and field overrides. */
  static reportXml(id: string, fields: CiTrapReportFields = {}): string {
    const f = { ...DEFAULT_FIELDS, ...fields };
    const attrs = [
      ['type', f.type],
      ['title', f.title],
      ['userCallsign', f.userCallsign],
      ['userDescription', f.userDescription],
      ['dateTime', f.dateTime],
      ['dateTimeDescription', f.dateTimeDescription],
      ['location', f.location],
      ['locationDescription', f.locationDescription],
      ['eventScale', f.eventScale],
      ['importance', f.importance],
      ['id', id],
    ]
      .map(([k, v]) => `${k}="${escapeXml(String(v))}"`)
      .join(' ');
    return (
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<report ${attrs}>\n` +
      `  <section title="Details" type="text"><option title="note"/></section>\n` +
      `</report>\n`
    );
  }

  /**
   * Pack a report into a single-entry, STORED (uncompressed) ZIP — the mission
   * package the server expects for create/update. Built by hand (no ZIP
   * dependency) using `zlib.crc32`; the server's `ZipInputStream` reads it.
   */
  static missionPackage(id: string, fields: CiTrapReportFields = {}): Buffer {
    return zipSingle('report.xml', CiTrapReportApi.reportXml(id, fields));
  }

  /** CREATE — POST a mission package. Returns 201 with `{ "id": "<id>" }`. */
  create = (id: string, opts: { clientUid: string } & CiTrapReportFields): Promise<APIResponse> => {
    const { clientUid, ...fields } = opts;
    return this.api.post(this.base, CiTrapReportApi.missionPackage(id, fields), { clientUid });
  };

  /** READ — GET a single report by id (default Accept returns the ZIP mission package). */
  getReport = (id: string, clientUid: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/${encodeURIComponent(id)}`, { clientUid });

  /** LIST — search reports (JSON array). Pass filters to narrow (e.g. `{ callsign }`). */
  search = (params: CiTrapSearchParams = {}): Promise<APIResponse> => {
    const query: Record<string, string> = {};
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined) query[k] = v;
    }
    return this.api.get(this.base, query);
  };

  /** UPDATE — PUT a full mission package (same id). Returns 200. */
  update = (id: string, opts: { clientUid: string } & CiTrapReportFields): Promise<APIResponse> => {
    const { clientUid, ...fields } = opts;
    return this.api.put(`${this.base}/${encodeURIComponent(id)}`, CiTrapReportApi.missionPackage(id, fields), {
      clientUid,
    });
  };

  /** DELETE — remove the report and its per-report mission. Returns 200. */
  remove = (id: string, clientUid: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/${encodeURIComponent(id)}`, { clientUid });
}

/** Build a ZIP archive containing one uncompressed (STORED) entry. */
function zipSingle(filename: string, content: string): Buffer {
  const name = Buffer.from(filename, 'utf8');
  const data = Buffer.from(content, 'utf8');
  const crc = crc32(data) >>> 0;

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); // local file header signature
  local.writeUInt16LE(20, 4); // version needed
  local.writeUInt16LE(0, 6); // flags
  local.writeUInt16LE(0, 8); // method: 0 = stored
  local.writeUInt16LE(0, 10); // mod time
  local.writeUInt16LE(0, 12); // mod date
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(data.length, 18); // compressed size
  local.writeUInt32LE(data.length, 22); // uncompressed size
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28); // extra length
  const localRecord = Buffer.concat([local, name, data]);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); // central dir header signature
  central.writeUInt16LE(20, 4); // version made by
  central.writeUInt16LE(20, 6); // version needed
  central.writeUInt16LE(0, 8); // flags
  central.writeUInt16LE(0, 10); // method: stored
  central.writeUInt16LE(0, 12); // mod time
  central.writeUInt16LE(0, 14); // mod date
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt16LE(0, 30); // extra length
  central.writeUInt16LE(0, 32); // comment length
  central.writeUInt16LE(0, 34); // disk number start
  central.writeUInt16LE(0, 36); // internal attrs
  central.writeUInt32LE(0, 38); // external attrs
  central.writeUInt32LE(0, 42); // local header offset
  const centralRecord = Buffer.concat([central, name]);

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // end of central dir signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // central dir start disk
  eocd.writeUInt16LE(1, 8); // entries on this disk
  eocd.writeUInt16LE(1, 10); // total entries
  eocd.writeUInt32LE(centralRecord.length, 12); // central dir size
  eocd.writeUInt32LE(localRecord.length, 16); // central dir offset
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([localRecord, centralRecord, eocd]);
}
