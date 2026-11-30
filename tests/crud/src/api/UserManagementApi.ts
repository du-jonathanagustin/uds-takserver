/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';
import { operations } from '../openapi.js';

/**
 * 5.8 mounts this API under `/Marti/api`. 5.7 served the same operations at
 * the root. The recorded surface decides which one this run calls.
 */
export function userManagementBase(): string {
  const prefixed = '/Marti/api/user-management/api';
  if (operations().some((op) => op.path.startsWith(prefixed))) return prefixed;
  return '/user-management/api';
}

/**
 * A file-based user account as the User Management surface models it.
 *
 * The three group lists correspond to the three drop targets the Configuration
 * Guide describes in section 17: the groups a user belongs to, and the
 * direction-restricted subsets for inbound-only and outbound-only membership.
 */
export interface ManagedUser {
  username: string;
  password?: string;
  groupList?: string[];
  groupListIN?: string[];
  groupListOUT?: string[];
}

/**
 * Resource client for the User Management API backing section 17 of the
 * Configuration Guide. It manages file-based users only; LDAP and Active
 * Directory accounts are not administered here.
 *
 * The request body uses `groupList`, `groupListIN` and `groupListOUT`. Sending a
 * `groups` field instead is accepted by the transport and then fails inside the
 * server with an empty 500, so the field names matter more than usual.
 *
 *   CREATE   POST   /user-management/api/new-user               -> 200
 *   BULK     POST   /user-management/api/new-users              -> 200
 *   LIST     GET    /user-management/api/list-users             -> 200 [{username}]
 *   GROUPS   GET    /user-management/api/get-groups-for-user/{username}
 *   REGROUP  PUT    /user-management/api/update-groups          -> 200
 *   PASSWORD PUT    /user-management/api/change-user-password   -> 200
 *   REMOVE   DELETE /user-management/api/delete-user/{username} -> 200
 */
export class UserManagementApi {
  private readonly base = userManagementBase();
  constructor(private readonly api: ApiClient) {}

  create = (user: ManagedUser): Promise<APIResponse> =>
    this.api.post(`${this.base}/new-user`, {
      username: user.username,
      password: user.password,
      groupList: user.groupList ?? [],
      groupListIN: user.groupListIN ?? [],
      groupListOUT: user.groupListOUT ?? [],
    });

  createMany = (users: ManagedUser[]): Promise<APIResponse> =>
    this.api.post(`${this.base}/new-users`, users);

  list = (): Promise<APIResponse> => this.api.get(`${this.base}/list-users`);

  groupsForUser = (username: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/get-groups-for-user/${encodeURIComponent(username)}`);

  listGroupNames = (): Promise<APIResponse> => this.api.get(`${this.base}/list-groupnames`);

  usersInGroup = (group: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/users-in-group/${encodeURIComponent(group)}`);

  updateGroups = (user: ManagedUser): Promise<APIResponse> =>
    this.api.put(`${this.base}/update-groups`, {
      username: user.username,
      groupList: user.groupList ?? [],
      groupListIN: user.groupListIN ?? [],
      groupListOUT: user.groupListOUT ?? [],
    });

  changePassword = (username: string, password: string): Promise<APIResponse> =>
    this.api.put(`${this.base}/change-user-password`, { username, password });

  remove = (username: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/delete-user/${encodeURIComponent(username)}`);

  /** Usernames currently known to the file-based backend. */
  async usernames(): Promise<string[]> {
    const response = await this.list();
    const body = (await response.json()) as Array<{ username: string }>;
    return (body ?? []).map(entry => entry.username);
  }

  /** The three group lists for a user, or undefined when the user is unknown. */
  async groups(username: string): Promise<ManagedUser | undefined> {
    const response = await this.groupsForUser(username);
    if (response.status() !== 200) return undefined;
    return (await response.json()) as ManagedUser;
  }
}
