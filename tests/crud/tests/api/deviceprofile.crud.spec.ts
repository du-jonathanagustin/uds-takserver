/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { DeviceProfileApi, type DeviceProfile } from '../../src/api/DeviceProfileApi.js';
import { uniqueId } from '../../src/unique.js';

/**
 * Full CRUD user journey for a Device Profile (`profile-admin-api`), run as an
 * ordered lifecycle: a real profile is created on the server, read back, listed,
 * updated, deleted, and confirmed gone — the shape of an operator managing an
 * enrollment/connection profile. Serial so each step builds on the last; the
 * unique name makes the journey repeatable and parallel-safe, and afterAll
 * guarantees no orphan is left behind even if a step fails.
 *
 * Every status code and shape below was observed against the live server:
 *   POST   /Marti/api/device/profile/{name}  -> 201 (empty body)
 *   GET    /Marti/api/device/profile/{name}  -> 200 { data: {...} }  (single object)
 *   GET    /Marti/api/device/profile         -> 200 { data: [...] }  (array)
 *   PUT    /Marti/api/device/profile/{name}  -> 200 (persists active + tool)
 *   DELETE /Marti/api/device/profile/{id}    -> 200 (delete keys off numeric id)
 *   GET    /Marti/api/device/profile/{name}  -> 404 { status: 'NOT_FOUND' } once gone
 */
test.describe.serial('Device Profile CRUD journey @api @crud @deviceprofile', () => {
  const name = uniqueId('e2e-deviceprofile');
  // The server assigns the numeric id on create; captured on READ, used on DELETE.
  let createdId: number | undefined;

  test.afterAll(async () => {
    // Robust cleanup: look the profile up by name and delete by its id if it
    // still exists, so no orphan survives even if a middle step threw. Any
    // failure here (already gone, transient) must never fail the run.
    const client = await ApiClient.createAuthenticated();
    const profiles = new DeviceProfileApi(client);
    await profiles
      .get(name)
      .then(async (res) => {
        if (res.ok()) {
          const body = await res.json();
          await profiles.remove(body.data.id);
        }
      })
      .catch(() => {});
    await client.dispose().catch(() => {});
  });

  test('CREATE returns 201', async ({ api }) => {
    const res = await new DeviceProfileApi(api).create(name);
    expect(res.status(), await res.text()).toBe(201);
  });

  test('READ returns the created profile with server defaults', async ({ api }) => {
    const res = await new DeviceProfileApi(api).get(name);
    expect(res.status()).toBe(200);
    const body = await res.json();
    const profile: DeviceProfile = body.data;
    expect(profile.name).toBe(name);
    expect(typeof profile.id).toBe('number');
    // Observed defaults for a freshly created profile.
    expect(profile.active).toBe(true);
    expect(profile.applyOnEnrollment).toBe(true);
    expect(profile.applyOnConnect).toBe(false);
    expect(profile.type).toBe('Enrollment');
    expect(profile.tool).toBeNull();
    expect(profile.groups).toEqual([]);
    createdId = profile.id;
  });

  test('LIST includes the profile', async ({ api }) => {
    const res = await new DeviceProfileApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.map((p: DeviceProfile) => p.name)).toContain(name);
  });

  test('UPDATE persists changed fields', async ({ api }) => {
    const profiles = new DeviceProfileApi(api);
    // Read the current profile, mutate it, and PUT it back — the way an operator
    // edits a profile. `active` (true->false) and `tool` (null->value) were both
    // observed to persist through the round-trip.
    const current: DeviceProfile = (await (await profiles.get(name)).json()).data;
    const updated: DeviceProfile = { ...current, active: false, tool: 'e2e-tool' };
    const put = await profiles.update(name, updated);
    expect(put.status()).toBe(200);

    const after: DeviceProfile = (await (await profiles.get(name)).json()).data;
    expect(after.active).toBe(false);
    expect(after.tool).toBe('e2e-tool');
    // Untouched fields are unchanged.
    expect(after.name).toBe(name);
    expect(after.id).toBe(current.id);
  });

  test('DELETE removes the profile', async ({ api }) => {
    expect(createdId, 'id captured on READ').toBeDefined();
    const res = await new DeviceProfileApi(api).remove(createdId!);
    expect(res.status()).toBe(200);
  });

  test('READ after delete is 404 Not Found', async ({ api }) => {
    const res = await new DeviceProfileApi(api).get(name);
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.status).toBe('NOT_FOUND');
  });

  test('LIST no longer includes the profile', async ({ api }) => {
    const res = await new DeviceProfileApi(api).list();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.map((p: DeviceProfile) => p.name)).not.toContain(name);
  });
});

/**
 * Guide section 11 describes two moments a device receives a profile: when it enrolls
 * for a certificate, and optionally when it connects. The enrollment half lives with
 * the certificate specs; this is the connection half, plus the tool-scoped package a
 * device pulls by name.
 *
 * All of it answers on a server with no profiles configured, which is what makes the
 * contract testable here - the endpoints report emptiness rather than absence.
 */
test.describe('Device profile delivery @api @deviceprofile', () => {
  test('a device connecting with no applicable profile gets 204, not 404', async ({ api }) => {
    const response = await new DeviceProfileApi(api).onConnection('e2e-probe');

    expect(response.status()).toBe(204);
  });

  test('the connection endpoint requires both of its parameters', async ({ api }) => {
    // clientUid and syncSecago are both required; without them the server refuses
    // rather than assuming a default sync window.
    const response = await api.get('/Marti/api/device/profile/connection');

    expect(response.status()).toBe(400);
  });

  test('DIRECTORIES lists across profiles and takes no parameters', async ({ api }) => {
    const response = await new DeviceProfileApi(api).directories();

    expect(response.status()).toBe(200);
    const body = (await response.json()) as { type?: string; data?: unknown[] };
    expect(body.type).toBe('String');
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('a tool with no profile package answers 204', async ({ api }) => {
    const response = await new DeviceProfileApi(api).forTool('atak', 'e2e-probe');

    expect(response.status()).toBe(204);
  });

  test('a file missing from a tool package is 404, not 204', async ({ api }) => {
    // The distinction matters: 204 means the package is empty, 404 means the file is
    // not in it.
    const response = await new DeviceProfileApi(api).toolFile('atak', 'prefs.pref', 'e2e-probe');

    expect(response.status()).toBe(404);
  });
});
