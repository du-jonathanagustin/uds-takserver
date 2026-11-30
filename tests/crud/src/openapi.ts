/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { readFileSync } from 'node:fs';
import { missionRoutesPatched } from './patches.js';
import { snapshotPath, takVersion } from './version.js';

/**
 * Loader + index over the TAK Server OpenAPI document recovered from the running
 * server (`GET /v3/api-docs`, springdoc). This is the source of truth for the
 * API surface — the exhaustive tests iterate it rather than hand-listing routes,
 * so coverage tracks the server, not our memory of it.
 *
 * The document is selected BY VERSION (see version.ts): each recorded surface
 * lives at `tests/crud/openapi/<tak-version>.json`, and the default is the version
 * docker-bake.hcl builds. `tests/api/version.spec.ts` re-reads /v3/api-docs from the live
 * server and fails when it has drifted from the recorded one, so a server
 * upgrade cannot silently leave these tests exercising the previous surface.
 */
export type HttpMethod = 'get' | 'post' | 'put' | 'delete' | 'patch';

export interface Operation {
  path: string;
  method: HttpMethod;
  operationId: string;
  tags: string[];
  /** Path parameter names, e.g. ["guid"] for /missions/guid/{guid}. */
  pathParams: string[];
  /** True when a request body is required (POST/PUT create shapes). */
  requiresBody: boolean;
}

const spec = JSON.parse(readFileSync(snapshotPath(), 'utf8'));

// The recorded document is upstream's. When the server was built with the
// image's mission-route-paths.patch, three operations live at other paths, so
// the document is adjusted the same way before anything reads it.
if (missionRoutesPatched) {
  const { renames } = JSON.parse(
    readFileSync(new URL('../openapi/patches/mission-route-paths.json', import.meta.url), 'utf8'),
  ) as { renames: { method: string; from: string; to: string }[] };
  for (const { method, from, to } of renames) {
    const operation = spec.paths?.[from]?.[method];
    if (!operation) continue;
    delete spec.paths[from][method];
    if (Object.keys(spec.paths[from]).length === 0) delete spec.paths[from];
    (spec.paths[to] ??= {})[method] = operation;
  }
}

const METHODS: HttpMethod[] = ['get', 'post', 'put', 'delete', 'patch'];

export function operations(): Operation[] {
  const out: Operation[] = [];
  for (const [path, ops] of Object.entries<Record<string, any>>(spec.paths ?? {})) {
    for (const method of METHODS) {
      const op = ops[method];
      if (!op) continue;
      const pathParams = [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
      out.push({
        path,
        method,
        operationId: op.operationId ?? `${method}:${path}`,
        tags: op.tags ?? ['(untagged)'],
        pathParams,
        requiresBody: Boolean(op.requestBody?.required),
      });
    }
  }
  return out;
}

/** Operations for a single tag (e.g. "mission-api"). */
export function operationsForTag(tag: string): Operation[] {
  return operations().filter((o) => o.tags.includes(tag));
}

/** All GET operations — the safe subset for authenticated reachability checks. */
export function readOperations(): Operation[] {
  return operations().filter((o) => o.method === 'get');
}

/**
 * Substitute a harmless probe value for every path parameter, so an endpoint
 * with `{guid}` becomes callable. For unauthenticated checks the value is
 * irrelevant (auth is rejected first); for authed GETs we accept 2xx/4xx.
 */
export function fillPath(path: string, value = 'e2e-probe'): string {
  return path.replace(/\{[^}]+\}/g, encodeURIComponent(value));
}

export const info = spec.info ?? {};

/**
 * The OPENAPI FORMAT version (e.g. "3.1.0") -- NOT the TAK Server version.
 * springdoc stamps the document's own info.version as a literal "v0", so the
 * document cannot identify its server; `takVersion` is the one to report.
 */
export const openapiVersion: string = spec.openapi ?? 'unknown';

/** The TAK Server version whose recorded surface this module loaded. */
export { takVersion };
