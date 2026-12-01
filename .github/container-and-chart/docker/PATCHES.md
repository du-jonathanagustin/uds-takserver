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
| `dependency-security-updates.patch` | `gradle.properties`, `KMLMissionServletTests.java` | Thirteen version pins move to a release with published security fixes. One unit test changes because Mockito cannot inject into the servlet once Tomcat is 10.1.54 or later. | The pinned tag ships these versions or later. Check each pin when the submodule moves; drop the pins upstream has passed. |
| `netty-openssl-classes.patch` | `OpenSslServerContext.java`, `ReferenceCountedOpenSslClientContext.java`, `ReferenceCountedOpenSslEngine.java` | TAK's own copies of three Netty TLS classes, taken from Netty 4.1.130, do not compile against 4.1.137. The patch brings them to 4.1.137 and keeps TAK's changes. | Upstream's copies match the Netty version the build pins. Redo it whenever the Netty pin moves. |
| `logback-access-appender.patch` | `logback-spring.xml` | The HTTP access log's async wrapper is defined for every profile and its appender only for `api`, so Logback 1.5.19 and later stop every other service at start. | Upstream scopes the wrapper to the profile that defines the appender. |

## How the Netty patch is made

TAK's three classes carry a header that says how to update them: take the same
files from the Netty release and keep the changes marked `TAKSERVER`. That is
a three-way merge, with the Netty release TAK copied from as the base:

```bash
git merge-file <tak copy> <netty 4.1.130 original> <netty 4.1.137 original>
```

It merged without conflicts. One line TAK added itself still named a field
Netty renamed (`engineMap` to `engines`) and was changed by hand. TAK's
changes are: no host name check on the client side, and a method that
replaces the truststore of a running server.

The Federation Hub image (`../fedhub/Dockerfile`) builds from the same source
and applies `dependency-security-updates.patch` and
`netty-openssl-classes.patch` from this directory: the hub compiles
`takserver-fig-core`, where the three Netty classes are. It does not apply the
others, which change TAK Server code the hub does not use.

## What a version patch cannot fix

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
