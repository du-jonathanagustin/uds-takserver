/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { CertManagerApi } from '../../src/api/CertManagerApi.js';
import { uniqueId } from '../../src/unique.js';
import { config } from '../../src/config.js';

/**
 * Feature journey for the CertManager surface (tags cert-manager-api +
 * cert-manager-admin-api): an operator surveying the issued-certificate
 * inventory across its lifecycle buckets, exporting an archive, and exercising
 * the batch revoke/delete lifecycle — all against the LIVE server.
 *
 * SCOPE — why this is the largest verifiable subset, not a full create→delete of
 * an owned certificate:
 *   The only way to CREATE a TakCert is the enrollment surface (cert-manager-api:
 *   POST /Marti/api/tls/signClient), which requires a configured signing CA /
 *   enrollment TLS connector. This node has none: /tls/config and /tls/signClient
 *   both return 500 ("resource unavailable or not allowed"). certadmin itself has
 *   no create endpoint. So issuing then revoking/deleting an OWNED cert needs an
 *   external dependency (a CA) that is out of scope here. This journey instead
 *   fully verifies everything the live node does expose: the read/inventory
 *   surface, the ZIP export path, and the batch revoke/delete endpoints exercised
 *   on ids proven absent from the current inventory (a guaranteed no-op, so no
 *   state is changed and no orphan can be left behind).
 *
 * Repeatable + race-safe by construction: assertions are scoped to a uniqueId()
 * username namespace and to numeric ids read-and-proven absent at runtime, never
 * to global emptiness. Serial so the survey → export → batch-op → readback steps
 * are ordered.
 */
test.describe.serial('CertManager inventory & lifecycle journey @api @feature @certmanager', () => {
  /** A cert-owner namespace that provably owns nothing (never enrolled). */
  const username = uniqueId('e2e-certmanager');
  /** Numeric ids proven absent from the live inventory; batch ops on them are no-ops. */
  let absentIds: number[] = [];

  const envelopeIsTakCertList = (body: any) => {
    expect(body.type).toBe('TakCert');
    expect(Array.isArray(body.data)).toBe(true);
    expect(typeof body.nodeId).toBe('string');
  };

  test.beforeAll(async () => {
    // Read the real inventory and choose ids that are NOT present, so the later
    // batch revoke/delete are guaranteed no-ops (never touching foreign state).
    const client = await ApiClient.createAuthenticated();
    const res = await new CertManagerApi(client).listAll();
    const body = await res.json();
    const existing = new Set<number>((body.data ?? []).map((c: { id: number }) => c.id));
    const picked: number[] = [];
    for (let candidate = 2_100_000_001; picked.length < 2; candidate++) {
      if (!existing.has(candidate)) picked.push(candidate);
    }
    absentIds = picked;
    await client.dispose();
  });

  test.afterAll(async () => {
    // The journey creates no persistent resource (enrollment CA is disabled, so no
    // cert can be issued; the batch ops act on absent ids and change nothing). Guard
    // anyway with a best-effort batch delete of the exercised ids, ignoring errors.
    const client = await ApiClient.createAuthenticated();
    if (absentIds.length) await new CertManagerApi(client).deleteByIds(absentIds).catch(() => {});
    await client.dispose();
  });

  test('INVENTORY: full certificate list returns the TakCert envelope', async ({ api }) => {
    const res = await new CertManagerApi(api).listAll();
    expect(res.status(), await res.text()).toBe(200);
    envelopeIsTakCertList(await res.json());
  });

  test('BUCKETS: active/revoked/replaced/expired each return a TakCert list', async ({ api }) => {
    const certs = new CertManagerApi(api);
    for (const res of [
      await certs.listActive(),
      await certs.listRevoked(),
      await certs.listReplaced(),
      await certs.listExpired(),
    ]) {
      expect(res.status(), await res.text()).toBe(200);
      envelopeIsTakCertList(await res.json());
    }
  });

  test('NAMESPACE FILTER: a unique username owns no certificates', async ({ api }) => {
    const res = await new CertManagerApi(api).listAll(username);
    expect(res.status(), await res.text()).toBe(200);
    const body = await res.json();
    envelopeIsTakCertList(body);
    // Scoped assertion: OUR namespace is empty, regardless of any other tenant state.
    expect(body.data).toHaveLength(0);
  });

  test('EXPORT: batch download returns a ZIP archive', async ({ api }) => {
    const res = await new CertManagerApi(api).downloadByIds(absentIds);
    expect(res.status(), await res.text()).toBe(200);
    expect(res.headers()['content-type']).toContain('zip');
    // Real ZIP magic bytes ("PK") — the export path produces a valid archive even
    // when the requested id set resolves to no certificates.
    const bytes = await res.body();
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  test('REVOKE (batch): a no-op for ids owning no certificate', async ({ api }) => {
    const res = await new CertManagerApi(api).revokeByIds(absentIds);
    expect(res.status(), await res.text()).toBe(200);
  });

  test('DELETE (batch): a no-op for ids owning no certificate', async ({ api }) => {
    const res = await new CertManagerApi(api).deleteByIds(absentIds);
    expect(res.status(), await res.text()).toBe(200);
  });

  test('READBACK: the batch ops introduced no orphan into any list', async ({ api }) => {
    const certs = new CertManagerApi(api);
    for (const res of [await certs.listAll(), await certs.listRevoked()]) {
      expect(res.status()).toBe(200);
      const ids = new Set<number>(((await res.json()).data ?? []).map((c: { id: number }) => c.id));
      for (const id of absentIds) expect(ids.has(id)).toBe(false);
    }
  });

  test('the enrollment config reports the name entries certificates are stamped with', async ({ api }) => {
    test.skip(config.mode === 'certificate', '/Marti/api/tls is served on the 8446 connector only; 8443 answers 403');
    // A server with no certificateSigning block answers GET /Marti/api/tls/config with 500
    // "resource unavailable or not allowed" (the surface allow-list treats it
    // as a known 5xx). makeClientKeyStore on the same image still returns 200.
    const res = await new CertManagerApi(api).getTlsConfig();

    if (process.env.TAK_SIGNING_CA === '1') {
      expect(res.status(), await res.text()).toBe(200);
      expect(await res.text()).toContain('<nameEntry ');
      return;
    }
    expect(res.status(), await res.text()).toBe(500);
    expect(await res.text()).toContain('resource unavailable or not allowed');
  });

  test('ENROLLMENT: a client keystore is issued only by a server with a signing CA', async ({ api }) => {
    test.skip(config.mode === 'certificate', '/Marti/api/tls is served on the 8446 connector only; 8443 answers 403');
    // The call every ATAK device makes to get onto the server. This server has no
    // usable signing CA, so the same call returns 500 with an empty message and
    // code 6 rather than a PKCS#12.
    const res = await new CertManagerApi(api).makeClientKeyStore(`e2e-enroll-${Date.now()}`);
    if (process.env.TAK_SIGNING_CA === '1') {
      // With a signing CA the same call is the enrollment itself: a PKCS#12.
      expect(res.status()).toBe(200);
      expect((await res.body()).length).toBeGreaterThan(500);
      return;
    }
    const text = await res.text();

    expect(res.status(), text).toBe(500);
    expect(text).toContain('"code":6');
  });
});

/**
 * The enrollment profile endpoints. Both are reachable without a signing CA, which is
 * what makes them testable on a node that has none - they answer about the profile,
 * not about certificates.
 */
test.describe('Enrollment profile @api @certmanager', () => {
  test.skip(config.mode === 'certificate', '/Marti/api/tls is served on the 8446 connector only; 8443 answers 403');
  test('the enrollment profile is empty rather than absent', async ({ api }) => {
    const response = await new CertManagerApi(api).enrollmentProfile('e2e-probe');

    // 204, not 404: the endpoint exists whether or not a profile is configured, and
    // this server has none.
    expect(response.status()).toBe(204);
  });

  test('the enrollment profile requires the client uid', async ({ api }) => {
    // clientUid is a required query parameter; omitting it is a 400 rather than a
    // profile for an anonymous client.
    const response = await api.get('/Marti/api/tls/profile/enrollment');

    expect(response.status()).toBe(400);
  });

  test('a profile file that does not exist is a 404', async ({ api }) => {
    const response = await new CertManagerApi(api).profileToolFile(
      'atak',
      'prefs.pref',
      'e2e-probe',
    );

    expect(response.status()).toBe(404);
  });

  test('the profile file endpoint requires both its query parameters', async ({ api }) => {
    const response = await api.get('/Marti/api/tls/profile/tool/atak/file');

    expect(response.status()).toBe(400);
  });
});
