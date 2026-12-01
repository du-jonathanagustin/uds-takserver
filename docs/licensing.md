<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Licensing and export information

This page lists the license of this repository and of each component the
package builds or redistributes, where each component's source comes from, and
what is known about export control. Read it before you redistribute the package,
modify a component, or need to answer a compliance question. It records facts
about the project. It is not legal advice, and it is not a legal determination.

## This repository

The files in this repository are licensed under
[GPL-3.0-only](../LICENSE). Copyright © 2026 uds-takserver authors. Source files
carry a Software Package Data Exchange (SPDX) license header, and
`uds run lint:all` checks for it.

## Components built from source

The package builds these components from public source at a pinned tag. Each is
a git submodule under `upstream/`, so the exact source for a release is
recorded in this repository.

| Component | Source | Pinned at | License | Used for |
| --- | --- | --- | --- | --- |
| TAK Server | [TAK-Product-Center/Server](https://github.com/TAK-Product-Center/Server) | `5.7-RELEASE-14` | GPL-3.0 | The six TAK images |
| CloudTAK | [dfpc-coe/CloudTAK](https://github.com/dfpc-coe/CloudTAK) | `v13.112.3` | AGPL-3.0 | The `cloudtak` image |
| ATAK-CIV | [TAK-Product-Center/atak-civ](https://github.com/TAK-Product-Center/atak-civ) | `5.5.1.10` | GPL-3.0 | The optional test device only. It is a separate package |

No private or access-controlled source is used. The TAK images are not pulled
from a private registry. They are built here from the public tag. See
[Building the images](building.md).

## Other components in the package

The package also carries images and charts from other projects, each under its
own license. The software bills of materials (SBOMs) inside each release
package list every component and its license, and are the authoritative record
for a given release.

| Component | License |
| --- | --- |
| PostgreSQL | PostgreSQL License |
| PostGIS | GPL-2.0-or-later |
| Apache Ignite | Apache-2.0 |
| BusyBox, in every TAK image except `takserver-config` | GPL-2.0-only |
| GNU Bash, in the `takserver-ignite` image | GPL-3.0-or-later |
| NATS server and config reloader | Apache-2.0 |
| Velero, when file-system backup is on | Apache-2.0 |
| ws-scrcpy, in the test device viewer | MIT |

## What redistribution involves

A release package contains container images built from GPL-3.0 and AGPL-3.0
source. If you redistribute the package or a modified version of it, those
licenses apply to you. In particular:

- The corresponding source for the TAK and CloudTAK images is the pinned
  upstream tag plus the build files and patches in this repository, under
  `.github/container-and-chart/`. The TAK image build applies six patches to
  the TAK Server source: `cacheconfig-listener.patch`,
  `mission-route-paths.patch`, `dependency-security-updates.patch`, which
  raises library versions and adjusts one unit test to match,
  `netty-openssl-classes.patch`, which brings TAK Server's copies of three
  Netty classes to the raised Netty version,
  `logback-access-appender.patch`, which fixes the logging configuration the
  raised Logback rejects, and `transitive-library-floors.patch`, which raises
  two libraries that other libraries bring in.
- CloudTAK is under the AGPL-3.0, which also covers offering a modified version
  to users over a network. This package replaces CloudTAK's start script, adds
  sign-in, bootstrap, and basemap scripts next to it, and patches one
  dependency library in the built image, `@tak-ps/node-tak`, with
  `patch-node-tak.mjs`. It does not edit CloudTAK's own application source
  files. All of these files are in this repository.
- The package does not include TAK client applications other than the optional
  ATAK-CIV test device, which is built from the public source and signed with the
  debug keystore that ships in that repository.
- The ATAK-CIV build includes PGSC Mobile Video, binary libraries that the
  upstream repository supplies without source and describes as proprietary.
  Their own license governs redistribution. The build leaves out the MrSID
  Decode SDK, which contains Kakadu and is also proprietary. ATAK-CIV images
  built before 2026-11-30 include it.
- The TAK Server images do not contain the WebTAK application. The upstream
  source repository does not include it.

- Each TAK Server image and the CloudTAK image carries the upstream license
  files under `/licenses/`, and `/licenses/NOTICE.md`, which says the image is a
  modified build, lists this project's changes, and gives their date.
- Each release has source archives attached: one for this repository and one
  each for the TAK Server, CloudTAK, and ATAK-CIV source at the commits the
  release was built from, named `takserver-<version>-source-<component>.tar.gz`.
  `takserver-<version>-source-manifest.json` lists each commit and checksum.
  The ATAK-CIV archive holds pointer files in place of that repository's Git
  Large File Storage (LFS) objects, which include its third-party distribution
  files. Releases before this was added can have the archives added on request.

Check each license's full text for your own situation.

## Relationship to the upstream projects

TAK Server on UDS is an independent packaging project. It is not affiliated
with or endorsed by the TAK Product Center, the CloudTAK publisher, or Defense
Unicorns. Product names identify the software and platform this project
integrates.

The names TAK Server, ATAK, CloudTAK, and Unified Defense Stack (UDS) are
used only to say which software and platform the package contains or runs on.
Trademarks belong to their owners. The UDS Portal tile icons this package
supplies are drawn for this project and are not upstream artwork.

## Export control

The following are facts about the project. They are not a classification.

- Every component is built from source code that its authors published in a
  public repository, at the tags listed above.
- This repository adds deployment configuration, build files, tests, and
  documentation. All of it is public under GPL-3.0-only.
- The software uses cryptography: Transport Layer Security (TLS), client
  certificates, and PKCS#12 keystores.
- The maintainers have not obtained an export classification for this
  repository or its release packages.

The TAK Product Center, which publishes TAK Server and ATAK-CIV, makes these
statements. They are quoted as the publisher wrote them and are not this
project's own classification.

| Component | Publisher statement | Where |
| --- | --- | --- |
| ATAK-CIV | "ATAK-CIV is subject to the Export Administration Regulations (EAR) administered by the Department of Commerce, Bureau of Industry and Security (BIS), which advises this item is classified as EAR99." | Footer of [tak.gov](https://tak.gov/), read 2026-11-30 |
| TAK Server | "Distribution Statement A: Approved for public release; distribution is unlimited." | Source at tag `5.7-RELEASE-14`, for example `src/takserver-package/build.gradle` |
| Other TAK products | "Other TAK-CIV Product Lines are currently being evaluated for commodity determination." | Footer of [tak.gov](https://tak.gov/), read 2026-11-30 |

The publisher's software license agreement also says that TAK software "is
subject to United States export control laws". No publisher statement was found
for CloudTAK.

The U.S. Department of State publishes its commodity jurisdiction
determinations, which decide whether an item is on the U.S. Munitions List or
under the Commerce Control List (CCL). Its listing dated 2026-10-01 has these
entries from the TAK Product Center. Each names one version, and the versions
this package builds are later ones.

| Item as listed | Final determination | Date |
| --- | --- | --- |
| TAK Server Core, v. 1.3.13 | CCL ECCN 5D002.c.1 | 2020-04-01 |
| ATAK Core, v. 3.12 | EAR99 | 2019-11-26 |

ECCN is an Export Control Classification Number. The listing describes TAK
Server Core as software that "employs third-party software to perform standard
commercial encryption following commercial standards". The listed versions received
different determinations. These entries do not establish an export
classification for the software versions built here or for this package. The
listing has no entry for CloudTAK. Find the listing under Commodity
Jurisdictions, CJ Final Determinations, on the
[Directorate of Defense Trade Controls site](https://www.pmddtc.state.gov/).

Whether an export regulation, such as the International Traffic in Arms
Regulations (ITAR) or the EAR, applies to
your use depends on your circumstances. Ask your export compliance office or
legal counsel before you transfer the package across a border or to a
restricted party.

## Related documentation

- [Verify a release](how-to/verify-a-release.md) shows how to check a package's
  signature and build provenance.
- [Building the images](building.md) describes where each image's source comes from.
- [Security policy](../SECURITY.md)
- [Contributing](../CONTRIBUTING.md) covers the license of contributions.
