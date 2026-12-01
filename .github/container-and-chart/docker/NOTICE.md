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
on the dates below as follows:

- 2026-11-22: `cacheconfig-listener.patch` changes
  `src/takserver-common/src/main/java/com/bbn/marti/remote/config/DistributedConfiguration.java`
  so the configuration listener is registered only when cluster cache
  configuration is on. Before the change it was registered either way.
- 2026-11-30: `mission-route-paths.patch` changes
  `src/takserver-core/takserver-war/src/main/java/com/bbn/marti/sync/api/MissionApi.java`.
  It changes the path of three mission routes that upstream maps to the same
  path as another route, so each of the six routes can be called. Before the
  change a call to any of them failed with an ambiguous handler error.
- 2026-11-30: `dependency-security-updates.patch` changes
  `src/gradle.properties`. It raises the version of twelve libraries the
  build pins there (Tomcat, Netty, Jackson, Spring Framework, Spring Security,
  Spring LDAP, Spring Retry, the PostgreSQL driver, Logback, Log4j API,
  Commons Lang and JSON-java) to a later release that fixes published
  vulnerabilities. It also changes
  `src/takserver-core/src/test/java/tak/server/KMLMissionServletTests.java`,
  a unit test, so the test sets its servlet's fields itself; Mockito can no
  longer do so with the newer Tomcat.
- 2026-12-01: `netty-openssl-classes.patch` changes TAK Server's own copies of
  three Netty classes, `OpenSslServerContext.java`,
  `ReferenceCountedOpenSslClientContext.java` and
  `ReferenceCountedOpenSslEngine.java` under
  `src/takserver-fig-core/src/main/java/io/netty/handler/ssl/`.
  It brings them from Netty 4.1.130 to Netty 4.1.137 and keeps the changes
  TAK Server made to them. Netty is licensed Apache-2.0.
- 2026-12-01: `logback-access-appender.patch` changes
  `src/takserver-core/src/main/resources/logback-spring.xml`. It moves the
  HTTP access log's async appender and logger into the `api` profile, where
  the appender they wrap is defined. Before the change every other service
  had an async appender with nothing attached.
- 2026-12-01: `transitive-library-floors.patch` changes `src/build.gradle`.
  It adds Bouncy Castle (`bcprov-jdk15on`, `bcpkix-jdk15on`) 1.70 and JUnit
  4.13.1 to the version override that file already has, so the build uses
  those releases where other libraries ask for older ones.
- Every image except `takserver-config` runs on a base with no shell and
  carries BusyBox, unmodified, for the shell and the few commands its start
  scripts and probes run. It is the `busybox-static` package from the Debian
  package repository the Docker Hardened Images base uses. BusyBox is licensed
  GPL-2.0-only. Its source is the `busybox` source package at the version the
  image's `/var/lib/dpkg/status.d/busybox-static` records. Those images also
  add `port-open`, a short script from this repository. The copies of
  `api-readiness.sh`, `messaging-readiness.sh` and
  `generic-cluster-database-configuration.sh` in them call it where the
  originals call `nc -z`, and the last one calls BusyBox's `wget` where the
  original calls `curl`.
- `takserver-ignite` also carries `bash` (GPL-3.0-or-later) and `libtinfo6`
  (MIT), unmodified, from the same package repository, because Ignite's
  launcher is written for bash. Their versions are recorded the same way.
- The image adds `api-readiness.sh`, a Prometheus JMX exporter and its
  configuration, a seed `UserAuthenticationFile.xml`, and
  `publish-cert-configmap.sh`. It does not change other upstream files.

There is no warranty for this software, to the extent permitted by law. See
sections 15 and 16 of the license.
