/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { test, expect } from '@playwright/test';
import { selfSignedCa } from '../../src/pki.js';

/**
 * The life of a federation policy on the hub: two certificate authorities are
 * registered, a policy that lets one send to the other is saved, activated,
 * reversed, and the authorities are removed again.
 *
 * The hub has no endpoint that deletes a saved policy, so the two policies
 * this writes stay in its policy store under an e2e- name. The policy that was
 * active before the run is made active again.
 */
type CaGroup = { uid: string; subject: string };
type Edge = { graphType: 'EdgeCell'; id: string; source: { id: string }; target: { id: string } };
type Policy = { name: string; graphData: { nodes: Array<Record<string, unknown>> } };

function policy(name: string, groups: [string, string], from: 0 | 1): Policy {
  const group = (id: string, ca: string, x: number) => ({
    graphType: 'GroupCell',
    id,
    type: 'Group',
    federation: { name: ca, id, description: 'e2e', interconnected: false, allowTokenAuth: false, tokenAuthDuration: -1 },
    position: { x, y: 100 },
  });
  const ids = ['e2e-g-a', 'e2e-g-b'];
  return {
    name,
    version: 'e2e',
    type: 'Federation',
    description: 'written by the API suite',
    graphData: {
      nodes: [
        group(ids[0], groups[0], 100),
        group(ids[1], groups[1], 400),
        {
          graphType: 'EdgeCell',
          id: 'e2e-edge',
          type: 'Policy',
          federation: { name: 'e2e-edge', allowedGroups: [], disallowedGroups: [], groupsFilterType: 'allGroups', edgeFilters: [] },
          source: { id: ids[from] },
          target: { id: ids[1 - from] },
        },
      ],
    },
  } as Policy;
}

const edgeOf = (saved: Policy): [string, string] => {
  const edge = saved.graphData.nodes.find(n => n.graphType === 'EdgeCell') as unknown as Edge;
  return [edge.source.id, edge.target.id];
};

test.describe.serial('Federation policy lifecycle', () => {
  test.skip(
    process.env.RUN_FEDHUB_MUTATION_E2E !== '1',
    'set RUN_FEDHUB_MUTATION_E2E=1 to exercise endpoints that write hub state',
  );

  const suffix = Date.now().toString(36);
  const names = [`e2e-ca-a-${suffix}`, `e2e-ca-b-${suffix}`];
  const policyName = `e2e-policy-${suffix}`;
  const uids: string[] = [];
  let previous: string | undefined;

  test.afterAll(async ({ request }) => {
    for (const uid of uids) {
      await request.delete(`/api/deleteGroupCa/${encodeURIComponent(uid)}`).catch(() => {});
    }
    if (previous) await request.get(`/api/activateFederationPolicy/${encodeURIComponent(previous)}`).catch(() => {});
  });

  test('a file that is not a certificate is refused as a group authority', async ({ request }) => {
    const res = await request.post('/api/addNewGroupCa', {
      multipart: { file: { name: 'not-a-cert.pem', mimeType: 'application/x-pem-file', buffer: Buffer.from('not a certificate') } },
    });
    expect(res.status()).toBe(400);
  });

  test('REGISTER two certificate authorities', async ({ request }) => {
    for (const cn of names) {
      const res = await request.post('/api/addNewGroupCa', {
        multipart: { file: { name: `${cn}.pem`, mimeType: 'application/x-pem-file', buffer: selfSignedCa(`/O=e2e/CN=${cn}`) } },
      });
      expect(res.status(), cn).toBe(200);
    }
    const known = (await (await request.get('/api/getKnownCaGroups')).json()) as CaGroup[];
    for (const cn of names) {
      const group = known.find(g => g.subject.includes(`CN=${cn}`));
      expect(group, cn).toBeTruthy();
      uids.push(group!.uid);
    }
  });

  test('SAVE a policy that lets the first authority send to the second', async ({ request }) => {
    const res = await request.post('/api/saveFederationPolicy', { data: policy(policyName, [uids[0], uids[1]], 0) });
    expect(res.status(), await res.text()).toBe(200);
    expect(edgeOf((await res.json()) as Policy)).toEqual(['e2e-g-a', 'e2e-g-b']);

    const all = (await (await request.get('/api/federations')).json()) as Policy[];
    expect(all.map(p => p.name)).toContain(policyName);
    const one = await request.get(`/api/federation/${policyName}`);
    expect(one.status()).toBe(200);
    expect(((await one.json()) as Policy).name).toBe(policyName);
  });

  test('ACTIVATE it; the hub reports it as the active policy', async ({ request }) => {
    const before = await request.get('/api/getActivePolicy');
    if (before.status() === 200) previous = ((await before.json()) as Policy).name;

    // A name the hub does not know answers 200 on this version and leaves the
    // active policy as it was, so the readback is the check and not the status.
    expect((await request.get(`/api/activateFederationPolicy/e2e-no-such-policy-${suffix}`)).status()).toBe(200);
    if (previous) expect(((await (await request.get('/api/getActivePolicy')).json()) as Policy).name).toBe(previous);
    expect((await request.get(`/api/activateFederationPolicy/${policyName}`)).status()).toBe(200);
    const active = (await (await request.get('/api/getActivePolicy')).json()) as Policy;
    expect(active.name).toBe(policyName);
    expect(edgeOf(active)).toEqual(['e2e-g-a', 'e2e-g-b']);
  });

  test('UPDATE the graph to reverse the direction', async ({ request }) => {
    const res = await request.post('/api/saveFederationGraphPolicy', { data: policy(policyName, [uids[0], uids[1]], 1) });
    expect(res.status(), await res.text()).toBe(200);
    const read = (await (await request.get(`/api/graphAsJson/${policyName}`)).json()) as Policy | { nodes: unknown[] };
    expect(JSON.stringify(read)).toContain('e2e-edge');
    const saved = (await (await request.get(`/api/federation/${policyName}`)).json()) as Policy;
    expect(edgeOf(saved)).toEqual(['e2e-g-b', 'e2e-g-a']);
  });

  test('the broker views answer while the policy is active', async ({ request }) => {
    const connections = await request.get('/api/getActiveConnections');
    expect(connections.status()).toBe(200);
    expect(Array.isArray(await connections.json())).toBe(true);
    const metrics = (await (await request.get('/api/getBrokerGlobalMetrics')).json()) as Record<string, number>;
    expect(metrics.numConnectedClients).toBeGreaterThanOrEqual(0);
    expect(metrics.cpuCores).toBeGreaterThan(0);
    expect((await request.get('/api/getBrokerMetrics')).status()).toBe(200);
    expect(Array.isArray(await (await request.get('/api/getRegisteredPlugins')).json())).toBe(true);
    const selfCa = await request.get('/api/getSelfCaFile');
    expect(selfCa.status()).toBe(200);
    expect(await selfCa.text()).toContain('BEGIN CERTIFICATE');
  });

  test('disconnecting a federate that is not connected is not an error', async ({ request }) => {
    const res = await request.delete(`/api/disconnectFederate/e2e-not-connected-${suffix}`);
    expect([200, 404]).toContain(res.status());
  });

  test('REMOVE both authorities and put the earlier policy back', async ({ request }) => {
    for (const uid of uids) {
      expect((await request.delete(`/api/deleteGroupCa/${encodeURIComponent(uid)}`)).status()).toBe(200);
    }
    const known = (await (await request.get('/api/getKnownCaGroups')).json()) as CaGroup[];
    expect(known.filter(g => uids.includes(g.uid))).toEqual([]);
    if (previous) {
      expect((await request.get(`/api/activateFederationPolicy/${encodeURIComponent(previous)}`)).status()).toBe(200);
      expect(((await (await request.get('/api/getActivePolicy')).json()) as Policy).name).toBe(previous);
    }
  });
});
