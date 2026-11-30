<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Notice for this TAK Server image

This image is built by the uds-takserver project from the public TAK Server
source. It is not built, endorsed, or supported by the TAK Product Center.

## Source

- Upstream source: <https://github.com/TAK-Product-Center/Server>, at the tag in
  the `org.opencontainers.image.version` label and the commit in the
  `org.opencontainers.image.revision` label.
- Build files, patches, and added files: the repository in the
  `org.opencontainers.image.source` label, under
  `.github/container-and-chart/docker/`.

## License

TAK Server is licensed under the GNU General Public License version 3 with the
additional permissions in its license file. The upstream license files are in
`/licenses/takserver/`: `LICENSE.md`, `LICENSE.txt`, `THIRDPARTY.md`, and
`INTENT.md`. The files this project adds are licensed GPL-3.0-only.

## Modifications

This is a modified version of TAK Server. The uds-takserver project changed it
on 2026-11-22 as follows:

- `cacheconfig-listener.patch` changes
  `src/takserver-common/src/main/java/com/bbn/marti/remote/config/DistributedConfiguration.java`
  so the configuration listener is registered only when cluster cache
  configuration is on. Before the change it was registered either way.
- The image adds `api-readiness.sh`, a Prometheus JMX exporter and its
  configuration, a seed `UserAuthenticationFile.xml`, and
  `publish-cert-configmap.sh`. It does not change other upstream files.

There is no warranty for this software, to the extent permitted by law. See
sections 15 and 16 of the license.
