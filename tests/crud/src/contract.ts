/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import type { ValidateFunction } from 'ajv';
import { snapshotPath } from './version.js';

/**
 * Contract checker: validates live responses against the response schemas in the
 * recorded OpenAPI document.
 *
 * WHY A REAL VALIDATOR NOW. This was hand-rolled ("no external validator
 * dependency") and checked three things: the root type, that `required`
 * properties were present, and the primitive type of each first-level property.
 * Measured against the 5.7-release-43 surface, that silently ignored:
 *
 *     format                 244      array items        230
 *     nested properties      220      enum                13
 *     additionalProperties     7
 *
 * — with 196 of 198 component schemas containing at least one of them. A nested
 * object with wrong types, a malformed array element, or an out-of-enum status
 * string all conformed. It was shape-checking the top level and reporting it as
 * contract conformance.
 *
 * The schemas need no translation to be validated properly: the document is
 * OpenAPI **3.1.0**, the release that adopted JSON Schema 2020-12 wholesale
 * (confirmed in this document — zero `nullable`, zero boolean
 * `exclusiveMinimum`, the 3.0-era divergences). So `components.schemas` ARE
 * JSON Schema 2020-12 and Ajv validates them as-is.
 */
const spec = JSON.parse(readFileSync(snapshotPath(), 'utf8'));

/**
 * strict:false — an OpenAPI document carries annotation keywords that are not
 *   JSON Schema assertions (`example`, `xml`, `discriminator`, `deprecated`).
 *   Strict mode throws on them at compile time, which would fail every contract
 *   test for a reason that has nothing to do with the response.
 * allErrors — report every violation in one run rather than the first, so a
 *   failure names the whole problem instead of costing a round trip per field.
 * validateFormats:false — this is the SPEC-CORRECT default, not a shortcut. In
 *   JSON Schema 2020-12 `format` is an annotation unless the format-assertion
 *   vocabulary is explicitly enabled, and OpenAPI's own `int32`, `int64` and
 *   `binary` are not JSON Schema formats at all, so asserting them would
 *   manufacture failures TAK is not actually in breach of.
 */
const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false });

/** Compiled validators, keyed by the schema they came from. Compiling the
 *  198-schema component set per assertion is the difference between a contract
 *  suite that runs in seconds and one that runs in minutes. */
const compiled = new Map<string, ValidateFunction>();

export interface JsonSchema {
  type?: string;
  required?: string[];
  properties?: Record<string, unknown>;
  $ref?: string;
  [k: string]: unknown;
}

/**
 * The JSON response schema for a given operation's success status (200/201),
 * returned RAW — a `$ref` is left intact rather than dereferenced, because Ajv
 * resolves references itself and doing it here would lose everything below the
 * first level, which is exactly the bug this file was fixed for.
 */
export function responseSchema(path: string, method: string): JsonSchema | undefined {
  const op = spec.paths?.[path]?.[method];
  const responses = op?.responses ?? {};
  const status = ['200', '201'].find((s) => responses[s]) ?? Object.keys(responses)[0];
  const media = responses?.[status]?.content?.['application/json'] ?? responses?.[status]?.content?.['*/*'];
  return media?.schema;
}

function validatorFor(schema: JsonSchema): ValidateFunction {
  const key = JSON.stringify(schema);
  const hit = compiled.get(key);
  if (hit) return hit;
  // The document's own `components` are carried into the compiled root so that
  // internal `#/components/schemas/...` pointers resolve. In 2020-12 `$ref` may
  // sit beside sibling keywords, so this works for a bare $ref as well as for an
  // inline schema that references components further down.
  const fn = ajv.compile({ ...schema, components: spec.components });
  compiled.set(key, fn);
  return fn;
}

/**
 * Returns a list of contract violations for `body` against `schema`.
 * Empty = conforms.
 */
export function violations(body: unknown, schema: JsonSchema | undefined): string[] {
  if (!schema) return [];
  const validate = validatorFor(schema);
  if (validate(body)) return [];
  return (validate.errors ?? []).map((e) => {
    const where = e.instancePath || 'root';
    const extra = e.params && Object.keys(e.params).length ? ` (${JSON.stringify(e.params)})` : '';
    // The keyword is included because Ajv's prose does not always name the
    // constraint that failed -- an `enum` violation reads "must be equal to one
    // of the allowed values", which says nothing greppable about which rule the
    // response broke.
    return `${where}: [${e.keyword}] ${e.message}${extra}`;
  });
}
