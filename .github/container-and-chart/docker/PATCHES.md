<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Patches to the TAK Server source

The image is built from the `upstream/takserver` submodule at a pinned tag.
Every change this project makes to that source is a patch file in this
directory. The Dockerfile applies each one with `git apply --check` first, so
a patch that no longer fits the source stops the build, and then checks that
the set of changed files is exactly the set the patches name.

This table is the record of what is patched and why. A patch file with no row
here, or a row with no file, fails `tests/test_patch_ledger.py`.

| Patch | Files it changes | Why | Remove when |
| --- | --- | --- | --- |
| `cacheconfig-listener.patch` | `DistributedConfiguration.java` | With cluster cache configuration off, the configuration listener was still registered, and another node's save replaced this node's CoreConfig file. | Upstream registers the listener only when cache configuration is on. |
| `mission-route-paths.patch` | `MissionApi.java` | Three pairs of mission routes share one path, so Spring answers each with "Ambiguous handler methods" and a 500. | Upstream gives the by-name and by-guid handlers different paths. |
| `dependency-security-updates.patch` | `gradle.properties`, `KMLMissionServletTests.java` | Twelve version pins move to a release with published security fixes. One unit test changes because Mockito cannot inject into the servlet once Tomcat is 10.1.54 or later. | The pinned tag ships these versions or later. Check each pin when the submodule moves; drop the pins upstream has passed. |

The Federation Hub image (`../fedhub/Dockerfile`) builds from the same source
and applies `dependency-security-updates.patch` from this directory. It does
not apply the other two, which change TAK Server code the hub does not use.

## What a version patch cannot fix

- **Netty stays at 4.1.136.** `takserver-fig-core` has its own copies of three
  `io.netty.handler.ssl` classes. They do not compile against 4.1.137, and
  they replace Netty's classes at run time, so a fix inside those classes is
  not picked up by any Netty version.
- **Logback is not raised.** With 1.5.34 the server does not start: the logging
  configuration has an async appender with nothing attached, and that release
  reports it as an error.
- **Tomcat 10.1.62 has `CVE-2026-133325`**, which needs Tomcat clustering with
  TLS 1.3 and TLS-PSK. TAK Server does not use Tomcat clustering. Move the pin
  to 10.1.63 when it is published.

## Adding a patch

1. Make the change in a checkout of `upstream/takserver` and write it with
   `git diff > <name>.patch` in this directory.
2. Add the `COPY` and `git apply` step to the Dockerfile and the file to
   `.dockerignore`, and add its files to the changed-paths check.
3. Add a row above, a dated entry in `NOTICE.md`, and a test under `tests/`
   that says what the patch is allowed to change.
