/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '../../src/fixtures/test-fixtures.js';
import { ApiClient } from '../../src/api/ApiClient.js';
import { CertManagerApi } from '../../src/api/CertManagerApi.js';
import { config } from '../../src/config.js';
import { signingRequest } from '../../src/pki.js';
import { uniqueId } from '../../src/unique.js';

interface TakCert {
  id: number;
  hash: string;
  clientUid: string;
  subjectDn: string;
  revocationDate: string | null;
}

const certs = async (api: ApiClient): Promise<TakCert[]> =>
  ((await (await new CertManagerApi(api).listAll(config.admin.username)).json()) as { data: TakCert[] }).data;

/**
 * A client certificate from enrollment to revocation: the server signs a
 * request, the certificate shows up in the inventory, it is read and
 * downloaded by its hash, and it is revoked.
 *
 * Enrollment is the password-authenticated connector's job, so this runs with a
 * password login, and it needs the server to have a signing CA. The standalone
 * rig configures one and sets TAK_SIGNING_CA.
 */
test.describe.serial('Certificate enrollment journey @api @crud @certmanager', () => {
  test.skip(config.mode === 'certificate', '/Marti/api/tls is served on the 8446 connector only; 8443 answers 403');
  test.skip(process.env.TAK_SIGNING_CA !== '1', 'set TAK_SIGNING_CA=1 for a server configured with a signing CA');

  const signedUid = uniqueId('e2e-enroll');
  const generatedUid = uniqueId('e2e-keystore');
  let csr = '';
  let hash = '';
  let id = 0;

  test.afterAll(async () => {
    const client = await ApiClient.createAuthenticated();
    const mine = (await certs(client)).filter(c => [signedUid, generatedUid].includes(c.clientUid)).map(c => c.id);
    if (mine.length) await new CertManagerApi(client).deleteByIds(mine).catch(() => {});
    await client.dispose();
  });

  test('the enrollment configuration gives the name entries a request must carry', async ({ api }) => {
    const res = await new CertManagerApi(api).getTlsConfig();
    expect(res.status()).toBe(200);
    const entries = [...(await res.text()).matchAll(/<nameEntry name="([^"]+)" value="([^"]+)"/g)];
    expect(entries.length).toBeGreaterThan(0);
    // The common name has to be the signed-in user, and the rest the server's own entries.
    const subject = `/CN=${config.admin.username}` + entries.map(([, name, value]) => `/${name}=${value}`).join('');
    csr = signingRequest(subject);
  });

  test('a request for another user name is refused', async ({ api }) => {
    const other = signingRequest('/CN=e2e-someone-else');
    const res = await api.postRaw('/Marti/api/tls/signClient/v2', Buffer.from(other), 'text/plain', { clientUid: signedUid });
    expect(res.status()).toBe(500);
    expect((await certs(api)).filter(c => c.clientUid === signedUid)).toEqual([]);
  });

  test('SIGN the request; the certificate is issued to the user', async ({ api }) => {
    const res = await api.postRaw('/Marti/api/tls/signClient/v2', Buffer.from(csr), 'text/plain', { clientUid: signedUid });
    expect(res.status(), await res.text()).toBe(200);
    const issued = (await certs(api)).filter(c => c.clientUid === signedUid);
    expect(issued).toHaveLength(1);
    expect(issued[0].subjectDn).toContain(`CN=${config.admin.username}`);
    expect(issued[0].revocationDate).toBeNull();
    ({ hash, id } = issued[0]);
  });

  test('the older signing route returns a keystore for the same request', async ({ api }) => {
    const res = await api.postRaw('/Marti/api/tls/signClient', Buffer.from(csr), 'text/plain', { clientUid: generatedUid });
    expect(res.status()).toBe(200);
    expect((await res.body()).length).toBeGreaterThan(500);
  });

  test('READ and DOWNLOAD the certificate by its hash', async ({ api }) => {
    const manager = new CertManagerApi(api);
    const read = await manager.getByHash(hash);
    expect(read.status()).toBe(200);
    expect(((await read.json()) as { data: TakCert }).data.id).toBe(id);
    const download = await manager.downloadByHash(hash);
    expect(download.status()).toBe(200);
    expect(await download.text()).toContain('-----BEGIN CERTIFICATE-----');
  });

  test('REVOKE it by hash; it moves to the revoked list', async ({ api }) => {
    const manager = new CertManagerApi(api);
    expect((await manager.revokeByHash(hash)).status()).toBe(200);
    const revoked = ((await (await manager.listRevoked()).json()) as { data: TakCert[] }).data;
    expect(revoked.map(c => c.id)).toContain(id);
    const read = ((await (await manager.getByHash(hash)).json()) as { data: TakCert }).data;
    expect(read.revocationDate).not.toBeNull();
  });
});
