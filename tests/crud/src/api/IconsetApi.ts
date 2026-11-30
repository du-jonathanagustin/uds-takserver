/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { APIResponse } from '@playwright/test';
import type { ApiClient } from './ApiClient.js';

/**
 * Resource client for iconset upload.
 *
 * An iconset is a zip carrying an `iconset.xml` manifest alongside its images. The
 * OpenAPI document declares the request as `application/json`, but the schema is
 * `{file: binary}` and the server expects a multipart upload - posting JSON yields
 * a 500 with an HTML error page.
 *
 *   UPLOAD POST /Marti/api/iconset  (multipart, field `file`) -> 200 "You successfully uploaded"
 */
export class IconsetApi {
  private readonly base = '/Marti/api/iconset';
  constructor(private readonly api: ApiClient) {}

  /** Upload a zipped iconset. `content` is the raw zip. */
  upload = (name: string, content: Buffer): Promise<APIResponse> =>
    this.api.postMultipart(this.base, {
      file: { name, mimeType: 'application/zip', buffer: content },
    });
}
