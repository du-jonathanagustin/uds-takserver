<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Startup order

This page explains how the TAK Server components start in a fixed order on UDS,
and why: the config, messaging, API, and plugins Deployments wait for Ignite and
for each other, and a Pepr admission module writes that order before Kubernetes
stores the objects. Read it when TAK pods restart in sequence, a pod waits at an
init container, or you need to know what Ready means here. It describes the design
and does not teach a procedure. For the sizes that make the pods fit a node, see
[Memory sizing](memory-sizing.md). For the module that writes the order, see
[Configuration](configuration.md#the-takserver-oidc-module).

## How a cold install starts

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart LR
  ignite["Ignite"] --> config["takserver-config"]
  config --> messaging["takserver-messaging"]
  messaging --> api["takserver-api"]
  api --> plugins["takserver-plugins"]
  plugins --> ready["ConfigMap takserver-startup"]
  ready --> cloudtak["CloudTAK deploys"]
```

Each arrow means "waits for". Config waits for Ignite, messaging waits for
config, the API waits for messaging, and plugins waits for the other three. When all four are Available,
the package creates ConfigMap `takserver-startup`, and CloudTAK deploys after it.

The upstream cluster scripts exec java and do not wait. Admission on the four TAK Deployments, the Ignite ConfigMap, and the Ignite StatefulSet writes the startup shape before those objects are stored. A cold install rolls each Deployment once: config waits for Ignite, then messaging waits for config, then the API waits for messaging, then plugins waits for the other three. The watcher still scales those Deployments to zero, restarts Ignite, and scales them back only when a stored Ignite config is missing the SPI timeouts or the ServiceAccount token is not mounted. That is the upgrade from a package that admitted the objects without this webhook. A failed stop leaves them scaled down.

On a fresh install, if the TAK pods start before the `takserver-db-setup` Job finishes creating the schema, the watcher stops the four Deployments and starts them again in order without restarting Ignite. Before starting `takserver-config`, it waits (up to 120s) until the newest `Topology snapshot` line in the `takserver-ignite-0` log shows `clients=0`. A stopped pod's Ignite node can stay in the topology for up to the 30s failure detection timeout; waiting prevents stale Ignite members from blocking `distributed-configuration` deployment on the new config pod. If the log cannot be read or clients do not reach 0 within 120s, startup proceeds.

When the four are Available, the watcher creates ConfigMap `takserver-startup`, and the package health check waits for that ConfigMap before CloudTAK is deployed. Plugins stays last because it uses services from the other three, and an Ignite restart drops caches. Messaging does not start its JVM until config is Ready, and the API not until messaging is Ready, so the overlapping pair is the same set the node already runs once the install is up.

## Dependency waits and readiness

Each consumer pod's first init container is `wait-deps.sh`. It fails closed: Ignite port 47500 within 180s, then, for messaging, Deployment `takserver-config` updated and Ready within 300s. The API waits the same way for config and then for `takserver-messaging`. Plugins waits the same way for config, messaging, and the API. On restarts of `takserver-config` (such as CRL reloads or Helm upgrades), config waits up to 120s until the newest `Topology snapshot` line in `takserver-ignite-0` shows no stale clients beyond the Ready pods before starting. The pods' ServiceAccount `takserver-ignite` gets `get` on `pods/log`, limited to `takserver-ignite-0`.

The API waits for messaging because its Spring context calls the Ignite service `distributed-metrics-collector` at start, once and with no retry, and messaging is what deploys that service (`MessagingConfiguration`, `ApiOnlyConfiguration.metricsCollector` in the upstream source). When both waited only for config they started together. An API that reached the call first failed with `Failed to find deployed service: distributed-metrics-collector`. Its JVM did not exit, so the pod stayed not Ready until the startup probe gave up, 800 seconds later. The watcher's own start order has always been config, messaging, API, plugins; the init containers now match it.

Ready means the stock readiness script passed. A listening port is not the gate. The scripts truncate `/logs/takserver-*.log` at process start so a readiness grep cannot match a line from an earlier JVM in the same container. There is no retention Deployment in this chart.

API and messaging get a TCP `startupProbe` on 8443 and 8089. The budget is 80 periods of 10s, which covers the dependency waits plus about 300s for the process.

Readiness `timeoutSeconds` is 10 because those scripts call `nc` against Postgres and the default probe timeout is 1s. `pgrep -f` is not used. Messaging liveness is TCP 8089 on a 10s period.

## Class data sharing

A class-data-sharing archive was not added. The share of startup time spent loading classes is not measured, and the archive would add bytes to both images. `bench/phases.py` records pull, init, JVM-to-log, and log-to-Ready when the harness runs.

## Ignite configuration

`TAKIgniteConfig.xml` is the pre-created ConfigMap `tak-ignite-config`. `igniteFailureDetectionTimeoutSeconds` is 30. With `clusterEnabled`, the client builds only a Kubernetes Internet Protocol (IP) finder and client mode, so that attribute is not applied there. The schema has no `networkTimeout` attribute.

The Ignite server config sets discovery `networkTimeout` to 15000 and `failureDetectionTimeout` to 30000. `localAddress` stays unset: that is the path that binds every interface and still advertises a real address. `0.0.0.0` is resolved as the wildcard and registered as the node address. The representational state transfer (REST) interface is off because `OPTION_LIBS` does not include `ignite-rest-http`. `ConnectorConfiguration` has no `enabled` property, so the server Extensible Markup Language (XML) does not set one.

The Service is headless. The ServiceAccount token is mounted. Role-based access control (RBAC) allows the account to get and list pods and endpoints. Ignite work and `/tmp` are emptyDirs. The disruption budget is `floor(n/2)+1` with `n` odd (1).

## Authentication file and admin user

The image also creates `/work` (Tomcat's work directory under the `/` base) and ships an empty `UserAuthenticationFile.xml`. That file has no certificate fingerprint. `enable_admin.sh` runs `UserManager certmod -A` on `certs/files/admin.pem` after the server logs `Server started`. The messaging readiness script accepts `ROLE_ADMIN` in the file or the log line `adding new file-based user`, then still checks Postgres with the upstream `nc` command.

`FileAuthenticator` copies the auth file to a sibling `.backup` before it replaces the file. On the API pod that copy was `AccessDeniedException: UserAuthenticationFile.xml.backup` in the working directory `/`. CoreConfig sets the file to `/opt/tak/UserAuthenticationFile.xml`. The image creates `/opt/tak` mode 0777, which is also the JVM temp directory, and copies the empty auth file there.

## Related documentation

- [Memory sizing](memory-sizing.md) explains the container limits.
- [Configuration](configuration.md) lists the capabilities of the `takserver-oidc` module.
- [Repeated startup observations](startup-series.md) describes the tool that checks series of cold and warm startup measurements.
- [Check uptime and the UDS Portal](how-to/check-uptime-and-portal.md) shows how to check the running deployment.
