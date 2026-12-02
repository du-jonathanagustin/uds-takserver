<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Changes to CloudTAK in this image

CloudTAK's own source files are not edited. The image is built from the
upstream build, and the two things below change libraries it depends on. This
file is the record of what is changed and why. An entry in
`dependency-overrides.json` with no row here, or a row with no entry, fails
`tests/test_cloudtak_overrides.py`.

## Library versions

`dependency-overrides.json` is npm's `overrides` format. The build writes it
into the API's `package.json`, runs `npm install`, and then fails unless every
listed library is installed at exactly the listed version.

| Library | Upstream | Image | Why | Remove when |
| --- | --- | --- | --- | --- |
| `node-forge` | 1.4.0 | 1.4.4 | 21 scanner findings, 8 critical or high, cleared by 1.4.3; 1.4.4 fixes GHSA-w73w-hhm4-q25p, published after it. Used by `@tak-ps/node-p12` to read PKCS#12 files. | CloudTAK's lockfile has 1.4.4 or later. |
| `body-parser` | 2.3.0 | 2.4.0 | 1 high finding. Used by Express. | CloudTAK's lockfile has 2.4.0 or later. |
| `request` > `form-data` | 2.3.3 | 2.5.6 | 2 findings, both critical or high. | `request` is gone from the tree, or the lockfile has 2.5.6 or later. |
| `request` > `qs` | 6.5.5 | 6.16.1 | 2 findings, neither critical nor high. 6.16.1 is the version Express already uses in this tree; 6.14.1 cleared those two and has four findings of its own. | `request` is gone from the tree, or the lockfile has 6.16.1 or later for it. |
| `tokml` > `minimist` | 0.1.0 | 0.2.4 | 2 findings, 1 critical or high. | The lockfile has 0.2.4 or later for `tokml`. |

Every entry stays on the major version upstream resolved.

## Not changed

These have a published fix only in a different major version, so raising them
could change behavior and each needs its own look:

- `minimatch` 0.3.0 under `tap` (fix in 3.x), `uglify-js` 1.1.1 under
  `burrito` (fix in 2.x), `tough-cookie` 2.5.0 (fix in 4.x), `uuid` 3.4.0
  (fix in 11.x), `glob` 13.0.6 (fix in 14.x), `minimatch` 10.2.6 (fix in 11.x).
- `request` 2.88.2 has a finding with no fixed version. The library is
  deprecated.

## Source patch

| Patch | File it changes | Why | Remove when |
| --- | --- | --- | --- |
| `patch-node-tak.mjs` | `@tak-ps/node-tak/dist/index.js` | Keeps the TLS error listener, so a TLS error does not end the process. | Upstream `@tak-ps/node-tak` keeps the listener. |
