/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { expect, test } from '@playwright/test';

/**
 * Direct coverage of the Federation Hub REST endpoints that the UI journeys never
 * exercise. `FederationHubUIService` exposes 28 endpoints on `/api`; the browser specs
 * reach most of them incidentally, and these close the remainder.
 *
 * Every expectation here was taken from a live 5.7-RELEASE-43 hub rather than from
 * documentation, including the ones that record vendor behaviour we would otherwise
 * rediscover the hard way.
 */

type PolicyModel = {
  name: string;
  version: string;
  description: string | null;
  graphData: { nodes: Array<{ id: string }> | null } | null;
};

async function firstFederationId(request: import('@playwright/test').APIRequestContext) {
  const response = await request.get('/api/federations');
  expect(response.status()).toBe(200);
  const federations = (await response.json()) as PolicyModel[];
  expect(federations.length, 'the hub needs at least one saved policy').toBeGreaterThan(0);
  return federations[0].name;
}

test.describe('Federation Hub REST surface', () => {
  test('isAdmin answers 200 for an authorized client certificate', async ({ request }) => {
    // The handler is deliberately empty in FederationHubUIService: reaching it at all is
    // the authorization signal, so a 200 means the presented certificate is an authorized
    // hub administrator.
    const response = await request.get('/api/isAdmin');
    expect(response.status()).toBe(200);
  });

  test('allowFlowIndicators reports the deployed FederationHubUIConfig flag', async ({ request }) => {
    const response = await request.get('/api/allowFlowIndicators');
    expect(response.status()).toBe(200);
    expect(typeof (await response.json())).toBe('boolean');
  });

  test('getCaGroupNames is a subset of getKnownCaGroups', async ({ request }) => {
    const namesResponse = await request.get('/api/getCaGroupNames');
    expect(namesResponse.status()).toBe(200);
    const names = (await namesResponse.json()) as string[];
    expect(names).toEqual(expect.any(Array));

    const groupsResponse = await request.get('/api/getKnownCaGroups');
    expect(groupsResponse.status()).toBe(200);
    const groups = (await groupsResponse.json()) as Array<{ uid: string }>;

    // Known groups are all trusted CAs; names are only the groups assigned to
    // the active policy. A newly created empty policy therefore has no names
    // even though its trust store already contains the deployment CA.
    const knownUids = new Set(groups.map(group => group.uid));
    expect(names.every(name => knownUids.has(name))).toBe(true);
  });

  test('graphAsJson matches the federation the id resolves to', async ({ request }) => {
    const federationId = await firstFederationId(request);

    const byId = await request.get(`/api/federation/${encodeURIComponent(federationId)}`);
    expect(byId.status()).toBe(200);
    const graph = await request.get(`/api/graphAsJson/${encodeURIComponent(federationId)}`);
    expect(graph.status()).toBe(200);

    expect(await graph.json()).toEqual(await byId.json());
  });

  test('graphAsYaml serializes the same policy graphAsJson returns', async ({ request }) => {
    const federationId = await firstFederationId(request);

    const jsonResponse = await request.get(`/api/graphAsJson/${encodeURIComponent(federationId)}`);
    expect(jsonResponse.status()).toBe(200);
    const policy = (await jsonResponse.json()) as PolicyModel;

    const yamlResponse = await request.get(`/api/graphAsYaml/${encodeURIComponent(federationId)}`);
    expect(yamlResponse.status()).toBe(200);
    const yaml = await yamlResponse.text();

    // Jackson's YAMLFactory emits a document marker and quotes scalars. Comparing the
    // scalars rather than parsing keeps this dependency-free while still proving the two
    // representations describe one policy - the export path the policy manager relies on,
    // since it rewrites .yml to .json when loading.
    expect(yaml.startsWith('---')).toBe(true);
    expect(yaml).toContain(`name: "${policy.name}"`);
    expect(yaml).toContain(`version: "${policy.version}"`);
  });

  test('getKnownGroupsForGraphNode answers for every node of the active policy', async ({ request }) => {
    const activeResponse = await request.get('/api/getActivePolicy');
    expect(activeResponse.status()).toBe(200);
    const active = (await activeResponse.json()) as PolicyModel;

    const nodes = active.graphData?.nodes ?? [];
    test.skip(nodes.length === 0, 'active policy has no graph nodes to resolve groups for');

    for (const node of nodes) {
      const response = await request.get(`/api/getKnownGroupsForGraphNode/${encodeURIComponent(node.id)}`);
      expect(response.status(), node.id).toBe(200);
      expect(await response.json(), node.id).toEqual(expect.any(Array));
    }
  });

  test('getBrokerConfig returns the broker credentials in clear text', async ({ request }) => {
    // Vendor behaviour, asserted so it stays visible: an authorized administrator can read
    // the keystore, truststore and database passwords straight off this endpoint. If a
    // future release redacts them, this test should fail and the change be noticed rather
    // than silently relied upon.
    const response = await request.get('/api/getBrokerConfig');
    expect(response.status()).toBe(200);
    const config = (await response.json()) as Record<string, unknown>;

    for (const key of ['keystorePassword', 'truststorePassword', 'dbPassword']) {
      expect(config, key).toHaveProperty(key);
    }
    expect(config.keystoreType).toBe('JKS');
  });

  test('generateJwtToken issues a token for the requested attributes', async ({ request }) => {
    const response = await request.post('/api/generateJwtToken', {
      data: { attributes: { sub: 'api-surface-spec' }, expiration: 3600 },
    });
    expect(response.status()).toBe(200);
    const token = (await response.json()) as { token?: string; expiration?: number };
    expect(token.token, 'a JWT has three dot-separated segments').toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(token.expiration).toBe(3600);
  });
});

test.describe('Federation Hub REST surface - mutating endpoints', () => {
  // These rewrite live hub state, so they follow the repository convention for disruptive
  // suites and stay opt-in.
  test.skip(
    process.env.RUN_FEDHUB_MUTATION_E2E !== '1',
    'set RUN_FEDHUB_MUTATION_E2E=1 to exercise endpoints that write hub state',
  );

  test('updateBrokerConfig round-trips the running configuration', async ({ request }) => {
    const before = await request.get('/api/getBrokerConfig');
    expect(before.status()).toBe(200);
    const config = (await before.json()) as Record<string, unknown>;

    // Posting the configuration back unchanged proves the write path accepts exactly what
    // the read path produces. FederationHubServerConfigManager.saveConfig rewrites
    // configs/federation-hub-broker.yml, so a mismatch here would silently diverge the
    // running broker from the chart-rendered file.
    const update = await request.post('/api/updateBrokerConfig', { data: config });
    expect(update.status()).toBe(200);

    const after = await request.get('/api/getBrokerConfig');
    expect(after.status()).toBe(200);
    expect(await after.json()).toEqual(config);
  });

  test('saveFederationSettingsPolicy and saveFederationPluginsPolicy accept the active policy', async ({ request }) => {
    const activeResponse = await request.get('/api/getActivePolicy');
    expect(activeResponse.status()).toBe(200);
    const active = (await activeResponse.json()) as Record<string, unknown>;

    const settings = await request.post('/api/saveFederationSettingsPolicy', { data: active });
    expect(settings.status()).toBe(200);

    const plugins = await request.post('/api/saveFederationPluginsPolicy', { data: active });
    expect(plugins.status()).toBe(200);

    const stillActive = await request.get('/api/getActivePolicy');
    expect(stillActive.status()).toBe(200);
    expect(((await stillActive.json()) as { name: string }).name).toBe(
      (active as { name: string }).name,
    );
  });
});
