/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/** Minimal XML escaping for the few user-supplied values embedded in payloads. */
const xmlEscape = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Options for the checklist payload built by {@link ExCheckApi.create}. */
export interface ChecklistOptions {
  /** Owning client UID (recorded as the checklist's creatorUid). */
  clientUid: string;
  /** Human-readable checklist name; defaults to the uid. */
  name?: string;
  /** Free-text description. */
  description?: string;
  /** Creator callsign. */
  callsign?: string;
}

/** Options for the task payload built by {@link ExCheckApi.addTask}. */
export interface TaskOptions {
  /** Acting client UID. */
  clientUid: string;
  /** Task cell value. */
  value?: string;
  /** Ordering number within the checklist. */
  number?: number;
}

/**
 * Resource client for the ExCheck API ("ex-check-api" tag) — TAK's collaborative
 * checklist tool, layered on Missions and Enterprise Sync. Models the
 * create→read→list→update→delete lifecycle of an *active checklist*, recovered by
 * probing the running server:
 *   CREATE  POST   /Marti/api/excheck/checklist?clientUid          (xml body) -> 200, body = checklist uid
 *   READ    GET    /Marti/api/excheck/checklist/{uid}?clientUid               -> 200 application/xml
 *   LIST    GET    /Marti/api/excheck/checklist/active?clientUid              -> 200 <checklists>…</checklists>
 *   UPDATE  PUT    /Marti/api/excheck/checklist/{uid}/task/{taskUid}?clientUid (xml body) -> 201 (new task)
 *   DELETE  DELETE /Marti/api/excheck/checklist/{uid}?clientUid               -> 200 (deep-deletes the mission)
 *   (read after delete -> 404 {"status":"NOT_FOUND"})
 *
 * The wire format is the ExCheck checklist XML (root <checklist>, JAXB-unmarshalled
 * server-side); the OpenAPI spec types every body/response as a bare `string`, so
 * every shape here was confirmed against the live server rather than the schema.
 * Sending the caller-chosen uid inside <checklistDetails><uid> keeps the created
 * resource addressable and the journey repeatable.
 */
export class ExCheckApi {
  private readonly base = '/Marti/api/excheck/checklist';
  constructor(private readonly api: ApiClient) {}

  /** Serialize a valid ExCheck checklist document for the given uid. */
  static checklistXml(uid: string, opts: ChecklistOptions): string {
    const name = opts.name ?? uid;
    const description = opts.description ?? 'e2e excheck checklist';
    const callsign = opts.callsign ?? 'e2e';
    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<checklist>',
      '  <checklistDetails>',
      `    <name>${xmlEscape(name)}</name>`,
      `    <uid>${xmlEscape(uid)}</uid>`,
      `    <description>${xmlEscape(description)}</description>`,
      '    <startTime></startTime>',
      `    <templateName>${xmlEscape(name)}</templateName>`,
      `    <creatorUid>${xmlEscape(opts.clientUid)}</creatorUid>`,
      `    <creatorCallsign>${xmlEscape(callsign)}</creatorCallsign>`,
      '    <missions/>',
      '  </checklistDetails>',
      '  <checklistColumns>',
      '    <checklistColumn>',
      '      <columnName>Task</columnName>',
      '      <columnType>ShortString</columnType>',
      '      <columnWidth>100</columnWidth>',
      '      <columnBgColor>#FFFFFF</columnBgColor>',
      '      <columnTextColor>#000000</columnTextColor>',
      '      <columnEditable>true</columnEditable>',
      '    </checklistColumn>',
      '  </checklistColumns>',
      '  <checklistTasks/>',
      '</checklist>',
    ].join('\n');
  }

  /** Serialize a single ExCheck checklist task for the given task uid. */
  static taskXml(taskUid: string, opts: TaskOptions): string {
    const value = opts.value ?? 'e2e excheck task';
    const number = opts.number ?? 1;
    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<checklistTask>',
      '  <lineBreak>false</lineBreak>',
      '  <bgColor>#FFFFFF</bgColor>',
      `  <number>${number}</number>`,
      `  <uid>${xmlEscape(taskUid)}</uid>`,
      `  <value>${xmlEscape(value)}</value>`,
      '  <status>Pending</status>',
      '</checklistTask>',
    ].join('\n');
  }

  /** LIST active checklists — GET /checklist/active. */
  listActive = (clientUid: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/active`, { clientUid });

  /** CREATE (or update) a checklist from XML — POST /checklist. Returns 200; body is the uid. */
  create = (uid: string, opts: ChecklistOptions): Promise<APIResponse> =>
    this.api.post(this.base, ExCheckApi.checklistXml(uid, opts), { clientUid: opts.clientUid });

  /** READ a checklist as XML — GET /checklist/{uid}. */
  get = (uid: string, clientUid: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/${encodeURIComponent(uid)}`, { clientUid });

  /** UPDATE a checklist by adding/editing a task — PUT /checklist/{uid}/task/{taskUid}. 201 when new. */
  addTask = (uid: string, taskUid: string, opts: TaskOptions): Promise<APIResponse> =>
    this.api.put(
      `${this.base}/${encodeURIComponent(uid)}/task/${encodeURIComponent(taskUid)}`,
      ExCheckApi.taskXml(taskUid, opts),
      { clientUid: opts.clientUid },
    );

  /** READ a single checklist task as XML — GET /checklist/{uid}/task/{taskUid}. */
  getTask = (uid: string, taskUid: string, clientUid: string): Promise<APIResponse> =>
    this.api.get(
      `${this.base}/${encodeURIComponent(uid)}/task/${encodeURIComponent(taskUid)}`,
      { clientUid },
    );

  /** DELETE (stop) a checklist, deep-deleting its mission — DELETE /checklist/{uid}. */
  remove = (uid: string, clientUid: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/${encodeURIComponent(uid)}`, { clientUid });
}
