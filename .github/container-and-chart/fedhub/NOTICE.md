<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Notice for this Federation Hub image

This image is built by the uds-takserver project from the public TAK Server
source. It is not built, endorsed, or supported by the TAK Product Center.

## Source

- Upstream source: <https://github.com/TAK-Product-Center/Server>, at the tag in
  the `org.opencontainers.image.version` label and the commit in the
  `org.opencontainers.image.revision` label. The Federation Hub is part of that
  source tree.
- Build files and added files: the repository in the
  `org.opencontainers.image.source` label, under
  `.github/container-and-chart/fedhub/`.

## License

The Federation Hub is part of TAK Server, which is licensed under the GNU
General Public License version 3 with the additional permissions in its license
file. The upstream license files are in `/licenses/takserver/`: `LICENSE.md`,
`LICENSE.txt`, `THIRDPARTY.md`, and `INTENT.md`. The files this project adds are
licensed GPL-3.0-only.

## Third-party libraries

The Federation Hub archives bundle a few hundred third-party libraries under
their own licenses, mostly the Apache License 2.0, with others under the MIT,
BSD, Eclipse and GNU Lesser General Public licenses.

- `/licenses/takserver/third-party/THIRD-PARTY.md` lists every bundled library
  and the license it declares. It is generated from the archives when the image
  is built.
- `/licenses/takserver/third-party/files/` holds the license and notice files
  those libraries carry, unchanged, one directory per library.
- `/licenses/takserver/THIRDPARTY.md` is upstream's own list. It does not cover
  every library in the image, which is why the generated list exists.

## Modifications

The Federation Hub jars and default configuration files are the output of
upstream's `constructFedhubDockerZip` task. The uds-takserver project changed
the source that task builds from on 2026-12-01:

- `dependency-security-updates.patch`, the same file the TAK Server image
  applies, changes `src/gradle.properties`. It raises the versions of
  libraries the build pins there to a later release that fixes published
  vulnerabilities, so the jars bundle those versions. It changes no Federation
  Hub code. The patch is in the repository in the
  `org.opencontainers.image.source` label, under
  `.github/container-and-chart/docker/`.
- `netty-openssl-classes.patch`, also the same file the TAK Server image
  applies, changes TAK Server's own copies of three Netty classes under
  `src/takserver-fig-core/src/main/java/io/netty/handler/ssl/`, which the
  hub's jars include. It brings them from Netty 4.1.130 to Netty 4.1.137 and
  keeps the changes TAK Server made to them. Netty is licensed Apache-2.0.
- `transitive-library-floors.patch`, also the same file the TAK Server image
  applies, changes `src/build.gradle`. It adds Bouncy Castle
  (`bcprov-jdk15on`, `bcpkix-jdk15on`) 1.70 and JUnit 4.13.1 to the version
  override that file already has, so the build uses those releases where
  other libraries ask for older ones. The project made this change on
  2026-12-02.

The uds-takserver project added one file on 2026-11-30:

- `supervise.sh` replaces upstream's `configureInDocker.sh` as the entry point.
  It starts the policy manager first, waits for its Ignite listener, starts the
  broker, UI and plugin manager, and stops the container when any of the four
  exits. It runs the same `java` commands as upstream's start scripts, with
  temporary files under `/tmp` and fixed default heap sizes.

Upstream's start scripts, certificate scripts and Dockerfiles are not in the
image.

There is no warranty for this software, to the extent permitted by law. See
sections 15 and 16 of the license.
