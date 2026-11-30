<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Memory sizing

This page explains why the TAK Server containers have the memory and heap limits
they do, and how those limits relate to the Java heap and to the test node. Read
it before you change a limit, or when a TAK pod is killed for running out of
memory. It records measurements and reasoning and does not teach a procedure. To
apply a smaller or larger set of limits, use [Values profiles](profiles.md). For
the exact values, see
[Overrides compared with the developer example](configuration.md#overrides-compared-with-the-developer-example).

## Container limits

The default TAK container limits sum to 6912Mi: config 1280Mi, messaging 1536Mi, API 1536Mi, plugins 512Mi, Postgres 512Mi, and Ignite 1536Mi.

The continuous integration (CI) runners have 4 processor cores and about 15984Mi on both architectures. TAK, CloudTAK, and NATS memory limits sum to about 8992Mi, which fits that node. That counts the plugins limit of 512Mi that admission sets. Central processing unit (CPU) limits still sum above 4 because a 500m cap made Java virtual machine (JVM) startup miss the rollout bound. Limit overcommit on the rest of the node is UDS core, which this overlay does not set.

## Java heap and memory limits

The cluster scripts pass `-XX:MaxRAMPercentage` and do not pass `-Xmx`. `setenv-cluster.sh` defaults that percentage to 90. The non-cluster `setenv.sh` instead divides host `MemTotal` into heap megabytes, and the image does not use that script. On OpenJDK 17.0.16, `UseContainerSupport` reports a 1Gi cgroup limit and still leaves `MaxHeapSize` at a fraction of host RAM, so the percentage does not keep the heap inside the limit.

The image inserts `-Xms512m -Xmx512m` into the api, messaging, and config cluster scripts. `-Xmx` wins over `MaxRAMPercentage`. 512m is the heap Ignite's own warning asks for. A config process on the test runner logged `Runtime.maxMemory()` as 536870912. `ignite.sh` sets `-Xms1g -Xmx1g` only when `JVM_OPTS` is empty, and the chart always sets `JVM_OPTS`, so the server had no heap flag.

For the Ignite server, the overlay sets `-Xmx512m` and caps the default data region at 384 MiB. Those flags are not exported through `JDK_JAVA_OPTIONS`, because that variable also applies to `UserManager.jar`.

With UserManager capped at `-Xmx128m`, the messaging container was still killed for running out of memory (OOM) about 15 seconds after `Server started`. The 512m heap, metaspace, the 128MB off-heap cap, and the second JVM did not fit in 1Gi. The messaging Deployment copies `takserver.api.resources.limits`, so the overlay sets that limit to 1536Mi. `enable_admin.sh` runs UserManager with `-Xmx128m`.

The mounted `TAKIgniteConfig.xml` sets `cacheOffHeapInitialSizeBytes` to 67108864 and `cacheOffHeapMaxSizeBytes` to 134217728 so the 0.99 factor cannot reserve another heap-sized off-heap.

## Related documentation

- [Values profiles](profiles.md) has the `small` and `production` overlays.
- [Startup order](startup-order.md) explains how the pods start and what the init containers wait for.
- [Configuration](configuration.md) lists every override and the reason for each.
