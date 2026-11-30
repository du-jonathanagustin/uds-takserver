/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { GroupsApi, type GroupDirection } from '../../src/api/GroupsApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Feature journey for the Groups surface (`groups-api`), run as an ordered read
 * of the server's access-control topology — the shape of an operator inspecting
 * which groups exist and which live connections belong to them:
 *
 *   config cache flag -> list groups -> round-trip a group by name+direction ->
 *   look up a principal's membership -> list connected users -> resolve a live
 *   connection to its groups -> confirm an unknown connection is 404.
 *
 * Every one of the six `groups-api` operations is a GET, so this surface has **no
 * create/update/delete lifecycle** — a full CRUD cycle is genuinely out of scope
 * here, not skipped. Groups originate from LDAP or built-in SYSTEM provisioning,
 * never from this REST tag. The one state-mutating behaviour the server exposes
 * (GET on a *new* group name auto-registers an un-deletable in-memory SYSTEM
 * group) is deliberately avoided: the journey only reads the built-in `__ANON__`
 * group and live sessions, so it creates nothing and leaves no orphan. That makes
 * it inherently repeatable — assertions target platform invariants (`__ANON__`,
 * the caller's own live session, a uniquely-named unknown principal), never
 * global emptiness or a count. Serial so the connection captured while listing
 * users is available to the resolve step. Every assertion below matches a
 * response observed live against the running server.
 */
test.describe.serial('Groups access-control topology journey @api @feature @groups', () => {
  /** Built-in anonymous SYSTEM group — always present, provisioned by the platform. */
  const ANON = '__ANON__';
  /** A principal that cannot exist: proves unknown lookups resolve empty and stay isolated. */
  const unknownUser = uniqueId('e2e-groups');

  /** connectionId captured from the live user list, consumed by the resolve step. */
  let liveConnectionId: string;
  /** bitpos of __ANON__ observed in the group list, cross-checked in the round-trip. */
  let anonBitpos: number | undefined;

  test.afterAll(async () => {
    // Read-only surface: this journey creates no server-side resource (see the file
    // header — groups are provisioned via LDAP/SYSTEM config, not this REST tag), so
    // there is nothing to delete. This hook is the suite's cleanup contract; it is a
    // no-op here by design and can never fail the run.
  });

  test('CONFIG: group cache flag is a boolean', async ({ api }) => {
    const res = await new GroupsApi(api).groupCacheEnabled();
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(typeof body.data).toBe('boolean');
  });

  test('LIST: groups include the built-in __ANON__ SYSTEM group, all well-formed', async ({ api }) => {
    const res = await new GroupsApi(api).listGroups();
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);

    for (const g of body.data) {
      expect(typeof g.name).toBe('string');
      expect(['IN', 'OUT']).toContain(g.direction);
      expect(['LDAP', 'SYSTEM']).toContain(g.type);
    }

    const anon = body.data.find((g: { name: string }) => g.name === ANON);
    expect(anon, 'built-in __ANON__ group must be present').toBeTruthy();
    expect(anon.type).toBe('SYSTEM');
    anonBitpos = anon.bitpos;
    expect(typeof anonBitpos).toBe('number');
  });

  test('LIST: query-param variant still reports __ANON__', async ({ api }) => {
    const res = await new GroupsApi(api).listGroups({ useCache: false, sendLatestSA: false });
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(body.data.map((g: { name: string }) => g.name)).toContain(ANON);
  });

  test('READ: __ANON__ round-trips by name+direction, echoing the requested direction', async ({ api }) => {
    const groups = new GroupsApi(api);
    for (const direction of ['OUT', 'IN'] as GroupDirection[]) {
      const res = await groups.getGroup(ANON, direction);
      expect(res.status(), await res.text()).toBe(200);
      const g = (await res.json()).data;
      expect(g.name).toBe(ANON);
      expect(g.direction).toBe(direction);
      expect(g.type).toBe('SYSTEM');
      // Same group identity as the list view — the bitpos is direction-independent.
      expect(g.bitpos).toBe(anonBitpos);
    }
  });

  test('MEMBER: an unknown principal resolves to no group mapping (200, data omitted)', async ({ api }) => {
    const res = await new GroupsApi(api).getUserGroups(unknownUser);
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    // Server omits `data` entirely when the principal has no group membership.
    expect(body.data).toBeUndefined();
  });

  test('USERS: the connected-user list is non-empty and every entry is well-formed', async ({ api }) => {
    const res = await new GroupsApi(api).listUsers();
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
    // The caller's own authenticated session is a connected user, so the list is non-empty.
    expect(body.data.length).toBeGreaterThan(0);

    for (const u of body.data) {
      expect(typeof u.connectionId).toBe('string');
      expect(['WEB', 'CORE', 'WEBRMI', 'FEDERATE']).toContain(u.connectionType);
    }

    liveConnectionId = body.data[0].connectionId;
    expect(liveConnectionId).toBeTruthy();
  });

  test('RESOLVE: a live connection maps to its user and __ANON__ membership', async ({ api }) => {
    const res = await new GroupsApi(api).getUser(liveConnectionId);
    expect(res.status(), await res.text()).toBe(200);
    const data = (await res.json()).data;
    expect(data.user.connectionId).toBe(liveConnectionId);
    // Every connection carries the anonymous group in both directions.
    const anonDirections = (data.groups as { name: string; direction: string }[])
      .filter((g) => g.name === ANON)
      .map((g) => g.direction);
    expect(anonDirections).toEqual(expect.arrayContaining(['IN', 'OUT']));
  });

  test('RESOLVE: an unknown connectionId is 404', async ({ api }) => {
    const res = await new GroupsApi(api).getUser('E2EUNKNOWNCONNECTION000000000000');
    expect(res.status()).toBe(404);
  });
});
