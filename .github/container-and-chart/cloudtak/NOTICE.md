<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Notice for this CloudTAK image

This image is built by the uds-takserver project from the public CloudTAK
source. It is not built, endorsed, or supported by the CloudTAK maintainers.

## Source

- Upstream source: <https://github.com/dfpc-coe/CloudTAK>, at the version in the
  `org.opencontainers.image.version` label and the commit in the
  `org.opencontainers.image.revision` label.
- Build files, the patch, and added files: the repository in the
  `org.opencontainers.image.source` label, under
  `.github/container-and-chart/cloudtak/`.

## License

CloudTAK is licensed under the GNU Affero General Public License version 3. The
upstream license file is `/licenses/cloudtak/LICENSE`. The files this project
adds are licensed GPL-3.0-only.

## Modifications

This is a modified build of CloudTAK. The uds-takserver project changed it on
2026-11-22 as follows:

- CloudTAK's own API and web application files are copied from the upstream
  build unchanged.
- `patch-node-tak.mjs` changes one file of the `@tak-ps/node-tak` dependency,
  `dist/index.js`, so the TLS error listener is kept. That library is licensed
  MIT.
- 2026-11-30: `dependency-overrides.json` replaces five npm libraries in the
  API's `node_modules` with a later release that fixes published
  vulnerabilities: `node-forge`, `body-parser`, the `form-data` and `qs` that
  `request` uses, and the `minimist` that `tokml` uses. Each is under its own
  license, which the later release does not change.
- Development dependencies are removed from the API's `node_modules`.
- The image adds a start script, an nginx configuration, and sign-in, bootstrap,
  basemap, and error-guard scripts under `/home/etl/uds/` and `/home/etl/api/`.

There is no warranty for this software, to the extent permitted by law. See
sections 15 and 16 of the license.
