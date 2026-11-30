/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Throwaway key material for the journeys that upload a certificate authority
 * or enroll a client. Node has no API to create a certificate or a signing
 * request, so this is the one place the suite runs a program, and the program
 * is always local openssl. Nothing here reaches into the server.
 */
function openssl(args: string[]): void {
  execFileSync('openssl', args, { stdio: 'ignore' });
}

function scratch<T>(work: (dir: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), 'tak-suite-pki-'));
  try {
    return work(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** A self-signed certificate authority, as PEM. The key is discarded. */
export function selfSignedCa(subject: string): Buffer {
  return scratch(dir => {
    const cert = join(dir, 'ca.pem');
    openssl(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', subject, '-keyout', join(dir, 'ca.key'), '-out', cert]);
    return readFileSync(cert);
  });
}

/** A PKCS#10 request as TAK's signing routes take it: the base64 body, no armor. */
export function signingRequest(subject: string): string {
  return scratch(dir => {
    const request = join(dir, 'client.csr');
    openssl(['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-subj', subject, '-keyout', join(dir, 'client.key'), '-out', request]);
    return readFileSync(request, 'utf8').replace(/-----(BEGIN|END) CERTIFICATE REQUEST-----/g, '').replace(/\s+/g, '');
  });
}
