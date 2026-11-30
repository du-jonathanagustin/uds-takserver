/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';
import { userManagementBase } from './UserManagementApi.js';

/** The three group membership arrays a file user carries; all must be present (the
 *  server calls Arrays.asList on each, so a null array produces a 500 NPE). */
export interface GroupSet {
  groupList?: string[];
  groupListIN?: string[];
  groupListOUT?: string[];
}

/**
 * Resource client for the File User Account Management API
 * (tag `file-user-account-management-api`, resource `FileUser`) — the file-backed
 * local user store rooted at `/user-management/api`. Models the create→read→update→delete
 * lifecycle recovered from the running server:
 *   CREATE  POST   /user-management/api/new-user               (NewUserModel)        -> 200
 *   READ    GET    /user-management/api/get-groups-for-user/{username}               -> 200
 *   LIST    GET    /user-management/api/list-users                                   -> 200 [{username}]
 *   LIST    GET    /user-management/api/list-groupnames                              -> 200 [{groupname}]
 *   READ    GET    /user-management/api/users-in-group/{group}                       -> 200
 *   UPDATE  PUT    /user-management/api/update-groups          (SimpleUserGroupModel)-> 200
 *   UPDATE  PUT    /user-management/api/change-user-password   (UserPasswordModel)   -> 200
 *   DELETE  DELETE /user-management/api/delete-user/{username}                       -> 200
 *   (re-delete of a missing user -> 400 "User not found!")
 *
 * Not exercised by the CRUD journey (documented for completeness): `POST /new-users`
 * (bulk generation from a `[N]` expression) and `PUT /update-group-users` (group-centric
 * membership rewrite) are alternative bulk paths over the same store, not part of a single
 * user's lifecycle.
 */
export class FileUserApi {
  private readonly base = userManagementBase();
  constructor(private readonly api: ApiClient) {}

  /** CREATE a file user. All three group arrays are always sent (defaulting to empty)
   *  because the server dereferences each without a null check. */
  create = (
    username: string,
    opts: { password: string } & GroupSet,
  ): Promise<APIResponse> =>
    this.api.post(`${this.base}/new-user`, {
      username,
      password: opts.password,
      groupList: opts.groupList ?? [],
      groupListIN: opts.groupListIN ?? [],
      groupListOUT: opts.groupListOUT ?? [],
    });

  /** READ a single user's group membership (the per-user detail endpoint). */
  getGroups = (username: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/get-groups-for-user/${encodeURIComponent(username)}`);

  /** LIST all file usernames. */
  listUsers = (): Promise<APIResponse> => this.api.get(`${this.base}/list-users`);

  /** LIST all group names known to the file store. */
  listGroupNames = (): Promise<APIResponse> => this.api.get(`${this.base}/list-groupnames`);

  /** READ the members of a group. */
  usersInGroup = (group: string): Promise<APIResponse> =>
    this.api.get(`${this.base}/users-in-group/${encodeURIComponent(group)}`);

  /** UPDATE (replace) a user's group membership. */
  updateGroups = (username: string, groups: GroupSet): Promise<APIResponse> =>
    this.api.put(`${this.base}/update-groups`, {
      username,
      groupList: groups.groupList ?? [],
      groupListIN: groups.groupListIN ?? [],
      groupListOUT: groups.groupListOUT ?? [],
    });

  /** UPDATE a user's password. */
  changePassword = (username: string, password: string): Promise<APIResponse> =>
    this.api.put(`${this.base}/change-user-password`, { username, password });

  /** DELETE a user. Ignoring the response makes this safe to call from afterAll. */
  remove = (username: string): Promise<APIResponse> =>
    this.api.delete(`${this.base}/delete-user/${encodeURIComponent(username)}`);
}
