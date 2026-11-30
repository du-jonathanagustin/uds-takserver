/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/** A group's flow direction, as returned by the server (`Group.direction`). */
export type GroupDirection = 'IN' | 'OUT';

/**
 * Resource client for the Groups API — the server's access-control group and
 * connected-user introspection surface. Every operation tagged `groups-api` is a
 * GET: this is a **read-only** surface. Groups are provisioned out-of-band (LDAP,
 * or the built-in `SYSTEM` groups like `__ANON__`), never created through this
 * tag, so there is no create/update/delete lifecycle to drive here — the journey
 * reads config, lists the topology, and round-trips it against live connections.
 *
 * Lifecycle recovered from the running server (all 200 unless noted):
 *   CONFIG   GET /Marti/api/groups/groupCacheEnabled            -> { data: boolean }
 *   LIST     GET /Marti/api/groups/all[?useCache&sendLatestSA]  -> { data: Group[] }
 *   READ     GET /Marti/api/groups/{name}/{direction}           -> { data: Group }
 *   MEMBER   GET /Marti/api/groups/user?username={u}            -> { data?: Group[] } (data omitted when unmapped)
 *   USERS    GET /Marti/api/users/all                           -> { data: User[] }
 *   RESOLVE  GET /Marti/api/users/{connectionId}                -> { data: UserGroups } (404 when unknown)
 */
export class GroupsApi {
  private readonly groups = '/Marti/api/groups';
  private readonly users = '/Marti/api/users';
  constructor(private readonly api: ApiClient) {}

  /** Whether the server's in-memory group cache is enabled (`data` is a boolean). */
  groupCacheEnabled = (): Promise<APIResponse> => this.api.get(`${this.groups}/groupCacheEnabled`);

  /** List every group known to the server; `data` is a `Group[]`. */
  listGroups = (opts?: { useCache?: boolean; sendLatestSA?: boolean }): Promise<APIResponse> => {
    const params: Record<string, boolean> = {};
    if (opts?.useCache !== undefined) params.useCache = opts.useCache;
    if (opts?.sendLatestSA !== undefined) params.sendLatestSA = opts.sendLatestSA;
    return this.api.get(`${this.groups}/all`, params);
  };

  /**
   * Read a single group by name and direction; `data` is one `Group` echoing the
   * requested `direction`. NOTE (observed): requesting a *new* name auto-registers
   * an un-deletable in-memory SYSTEM group — only call this with a group that
   * already exists (e.g. the built-in `__ANON__`) to avoid leaking state.
   */
  getGroup = (name: string, direction: GroupDirection): Promise<APIResponse> =>
    this.api.get(`${this.groups}/${encodeURIComponent(name)}/${direction}`);

  /** Group membership for a username; `data` is omitted when the principal has no groups. */
  getUserGroups = (username: string): Promise<APIResponse> =>
    this.api.get(`${this.groups}/user`, { username });

  /** List all currently-connected users; `data` is a `User[]`, each with a `connectionId`. */
  listUsers = (): Promise<APIResponse> => this.api.get(`${this.users}/all`);

  /**
   * Resolve a connection to its user + groups; `data` is `{ user, groups }`.
   * Returns 404 for a connectionId the server does not currently track.
   */
  getUser = (connectionId: string): Promise<APIResponse> =>
    this.api.get(`${this.users}/${encodeURIComponent(connectionId)}`);
}
