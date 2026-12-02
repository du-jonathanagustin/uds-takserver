# Configuration

This page is the reference for configuring TAK Server on UDS: the Zarf package
variables, the package values that override them, the values overlay applied to
the upstream TAK chart, the capabilities of the `takserver-oidc` Pepr module, what
the config chart mounts, and the monitoring and logging objects the package
creates. Use it to look up a name or a default. It does not teach a procedure.

- To deploy, follow [Deploy a signed release](how-to/deploy-a-release.md).
- To size the pods for a node, see [Values profiles](profiles.md) and
  [Memory sizing](memory-sizing.md).
- To understand how certificates and startup work, read [Certificates](certificates.md)
  and [Startup order](startup-order.md).
- For hostnames and ports, see [Hosts and ports](reference.md#hosts-and-ports).

## The upstream chart

The package deploys the public TAK Server chart from
[TAK-Product-Center/Server](https://github.com/TAK-Product-Center/Server) tag
`5.7-RELEASE-14`, path `src/takserver-cluster/deployments/helm`. The chart is not
copied into this repository. `common/zarf.yaml` points Zarf at that git uniform
resource locator (URL). The chart version in that tag is `4.5.0`. It has no
`values.yaml`. Its example values files are `developer-values.yaml` and
`production-values.yaml`. The flavor is `upstream`, and
`uds run create-dev-package` passes `--flavor upstream`.

[![Demo clip: the Package custom resource reaches Ready after the deploy](../docs-site/public/demo/demo-clip-package-ready.jpg)](https://github.com/jonathanagustin/uds-takserver/releases/download/demo-run-44802574418-attempt-1/demo-clip-package-ready.mp4)

To check the package phase in your cluster, follow
[the post-install check](how-to/deploy-a-release.md#verification).

## Values

`values/common-values.yaml` is the overlay. `values/upstream-values.yaml` is an extra values file on the chart. Zarf replaces `###ZARF_VAR_DOMAIN###` and `###ZARF_VAR_TAK_IMAGE_TAG###` when the package is created. These are the package variables:

| Variable | Default | Used for |
| --- | --- | --- |
| `DOMAIN` | `uds.dev` | Gateway hosts, such as `takserver.uds.dev` |
| `TAK_IMAGE_TAG` | `5.7-RELEASE-14` | The six images under `ghcr.io/jonathanagustin/uds-takserver` |
| `IN_CLUSTER_DNS` | `true` | On uds-k3d, add CoreDNS rewrites so `DOMAIN` hosts resolve to the Istio gateways inside the cluster. See [Networking](networking.md#in-cluster-dns) |
| `PASSTHROUGH_HOSTS` | `takserver-api takserver-stream` | Hosts under `DOMAIN` that resolve to the passthrough gateway inside the cluster |
| `PLUGINS_MEMORY_REQUEST` | `320Mi` | Memory request for the TAK plugins container. See [Profiles](profiles.md#plugins-memory) |
| `PLUGINS_MEMORY_LIMIT` | `512Mi` | Memory limit for the TAK plugins container |
| `FILESYSTEM_BACKUP` | `false` | `true` runs a Velero node-agent and marks the TAK Postgres and CloudTAK PostGIS volumes for file-system backup. See [Data](data.md#backup) |
| `FILESYSTEM_BACKUP_OWNER` | `local` | Experimental file-system node-agent owner (`local` or `core`). See [ADR 0021](../adr/0021-velero-node-agent.md) |
| `POSTGRES_STORAGE_CLASS` | empty | StorageClass for the TAK Postgres volume. Empty keeps the cluster default. Set it only on a new install, because a StatefulSet cannot change its volume claim template. See [Data](data.md#backup) |
| `CLOUDTAK_STORAGE_CLASS` | empty | StorageClass for the CloudTAK PostGIS volume. Same rules as `POSTGRES_STORAGE_CLASS`. See [Data](data.md#backup) |

### Package values

`values/zarf-values.yaml` is the package values file, checked by `values/zarf-values.schema.json`. Zarf Values is beta. Chart mappings copy `global.domain` onto the config chart and CloudTAK, `health.enabled` onto the config chart, and `tak.imageTag` onto each upstream TAK image tag. Templated values files feed `global.domain`, `tak.imageTag`, `dns.inCluster`, `dns.passthroughHosts`, `tak.plugins.memoryRequest`, and `tak.plugins.memoryLimit` into the Pepr admission/watcher env, feed `tak.imageTag` into `certs.image` and CloudTAK's dump publisher image, and bridge `backup.filesystem.enabled`, `backup.filesystem.owner`, `storage.postgresClass`, and `storage.cloudtakClass` into the config, TAK, and CloudTAK charts before Helm renders.

Each default is the placeholder of the matching variable, for example `global.domain: "###ZARF_VAR_DOMAIN###"`. With no package value set the variable decides, exactly as before. `--set-variables DOMAIN=`, a bundle's `uds-config.yaml`, and Unified Defense Stack (UDS) command-line interface (CLI) bundles keep working unchanged. A package value only overrides its variable, for that key: `uds zarf package deploy --set-values global.domain=example.com`, or `--values`. The `images:` list in `zarf.yaml` uses a literal tag. `health.enabled` is the exception: it has no variable and defaults to `true`, so Helm sees a real value.

A file passed to `--values` sets the same keys:

```yaml title="values.yaml"
global:
  domain: example.com
```

| Package value | Defaults to | Overrides |
| --- | --- | --- |
| `global.domain` | `DOMAIN` | TAK, CloudTAK, and watcher hosts |
| `tak.imageTag` | `TAK_IMAGE_TAG` | the upstream TAK image tags, `certs.image`, CloudTAK's dump publisher image, and the watcher render image |
| `dns.inCluster` | `IN_CLUSTER_DNS` | the watcher's CoreDNS rewrite switch |
| `dns.passthroughHosts` | `PASSTHROUGH_HOSTS` | the watcher's passthrough host list |
| `tak.plugins.memoryRequest` | `PLUGINS_MEMORY_REQUEST` | the plugins memory request |
| `tak.plugins.memoryLimit` | `PLUGINS_MEMORY_LIMIT` | the plugins memory limit |
| `tak.scheduling` | `{}` (no variable) | where the four TAK Deployments may run. See [Pod scheduling](#pod-scheduling) |
| `backup.filesystem.enabled` | `FILESYSTEM_BACKUP` | Velero file-system backup annotations and node-agent switch |
| `backup.filesystem.owner` | `FILESYSTEM_BACKUP_OWNER` | file-system node-agent owner (`local` or `core`) |
| `storage.postgresClass` | `POSTGRES_STORAGE_CLASS` | TAK Postgres StatefulSet StorageClass |
| `storage.cloudtakClass` | `CLOUDTAK_STORAGE_CLASS` | CloudTAK PostGIS StatefulSet StorageClass |
| `health.enabled` | `true` (no variable) | the `tak-health` client-port checks. See [Client-port health](networking.md#client-port-health) |

`chartOverrides` accepts optional objects merged at the root of four application
charts: `takserver.uds-takserver-config`, `takserver.takserver-oidc`,
`takserver.takserver`, and `cloudtak.uds-cloudtak`. All four default to `{}`, so
ordinary package defaults stay unchanged. Core charts are outside this interface.
`chartOverrides.takserver.takserver` excludes Zarf-packaged image coordinates,
pull secrets, and upstream nginx ingress via `excludePaths` (matching the UDS
package template). For example, a file passed with `--values` can retain an
existing TAK chart resource setting:

```yaml
chartOverrides:
  takserver:
    takserver:
      postgresql:
        primary:
          resources:
            limits:
              memory: 512Mi
```

Keep the same storage class and claim-template settings when upgrading an
existing database. This interface does not resize or recreate storage. The
staged identity migration carries forward its complete reviewed baseline chart
overlays; it rejects overlays that override the identity phase.

`tests/test_package_values.py` renders the package with `uds zarf dev inspect manifests` and checks that a `DOMAIN` change moves the cert-enrollment and stream gateway hosts, the CoreConfig OpenID Connect (OIDC) URLs, CloudTAK, and the watcher, and that a package value wins over the variable. It checks that the plugins memory reaches both the admission and watcher env. It also checks that both database volumes have no StorageClass by default and get the one their variable names, and that `health.enabled=false` removes the `tak-health` pod, expose entry, and certificate.

Postgres is `ghcr.io/jonathanagustin/uds-takserver/postgis:18-3.6`, built in this repository from the official `postgres` image with PostGIS 3.6.4 for amd64 and arm64. The entrypoint upgrades a PostgreSQL 15 data directory. See [architecture decision record (ADR) 18](../adr/0018-upgrade-postgres-in-place.md).

NATS is still upstream chart 1.0.1. The overlay sets the server to `nats:2.15.3-alpine` and the config reloader to `natsio/nats-server-config-reloader:0.25.0`, and `zarf.yaml` packages those tags. The rendered config is one replica, clustering off, JetStream off, client port 4222, and monitor port 8222. NATS 2.15.3 accepts that file. There is no JetStream store, so an upgrade replaces the pod and TAK's client reconnects to `nats://takserver-nats:4222`. The previous server pin was `2.15.2-alpine`; the reloader stays at `0.25.0`. This repository does not build those images.

The overlay turns the chart's nginx ingress off. Instead, the UDS Package in `charts/takserver/templates/uds-package.yaml` exposes the browser user interface (UI) on the tenant gateway and the same ports through the passthrough gateway:

- `https://takserver.uds.dev` on the tenant gateway to `takserver-web` port 8447. The gateway re-encrypts and verifies TAK's certificate.
- `https://takserver.uds.dev` on the passthrough gateway to `takserver-api-service` port 8446
- `https://takserver-api.uds.dev` to `takserver-api-service` port 8443
- `https://takserver-stream.uds.dev` to `takserver-messaging-service` port 8089

`quic.enabled` is `false` by default. When it is `true`, TAK listens for QUIC on User Datagram Protocol (UDP) 8090 and the Package exposes that port with `protocol: UDP`. That traffic goes through Envoy Gateway, not Istio. Only the test bundle turns the flag on. See [Networking](networking.md#quic) and [ADR 20](../adr/0020-quic-through-envoy-gateway.md).

`k3d-core-slim-dev` does not select `istio-passthrough-gateway`. `bundle/uds-bundle.yaml` lists `core-base` `1.16.0-upstream` with that optional component, so the test deploy upgrades the slim install and turns the gateway on. `bundle/test-values.yaml` is applied only by that bundle.

Named overlays are in [Profiles](profiles.md). The package default stays `values/common-values.yaml`.

## TAK Server settings

The config chart writes `CoreConfig.xml`. Its `coreConfig` values set the TAK Server settings below. Each default is what the package has always deployed, so an install that sets none of them gets the same file as before.

| Value | Default | Sets |
| --- | --- | --- |
| `coreConfig.submission.ignoreStaleMessages` | `false` | Drop messages that arrive already stale |
| `coreConfig.submission.validateXml` | `false` | Validate each message against the Cursor on Target schema |
| `coreConfig.repository.numDbConnections` | `100` | Database connections for the message repository |
| `coreConfig.repository.insertionBatchSize` | `500` | Batch size for database inserts |
| `coreConfig.repeater.enabled` | `true` | Re-send emergency alerts until they are cancelled |
| `coreConfig.repeater.periodMillis`, `staleDelayMillis` | `3000`, `15000` | Repeater timing |
| `coreConfig.dissemination.enabled` | `true` | Message dissemination |
| `coreConfig.buffer.latestSA` | `true` | Send a connecting client the latest position of every other client |
| `coreConfig.buffer.missionUidLimit`, `missionContentLimit` | `2048` | Mission queue limits |
| `coreConfig.certificateSigning.validityDays` | `30` | Lifetime of certificates signed at enrollment |
| `coreConfig.certificateSigning.nameEntries` | `O=TAK`, `OU=UDS` | Subject entries on enrolled certificates. Keep them equal to the CA subject |
| `coreConfig.federation.enabled` | `true` | Federation |
| `coreConfig.federation.allowFederatedDelete`, `allowMissionFederation` | `false`, `true` | What federates may do |
| `coreConfig.federation.v1Enabled`, `v2Enabled` | `true` | Which federation protocols the server listens for |
| `coreConfig.federation.outgoing` | `[]` | Connections this server opens to another TAK Server or a Federation Hub |
| `coreConfig.federation.federateCAs` | `[]` | Groups exchanged with federates whose certificate a given CA issued |

`coreConfig.network.inputs` adds streaming inputs on the messaging pods, beside the built-in 8089:

```yaml
coreConfig:
  network:
    inputs:
      - name: sensors
        port: 8189
        groups: ["Sensors"]
        allowFrom:
          - remoteNamespace: sensors
            remoteServiceAccount: feeder
            remoteSelector:
              app: feeder
```

- Each input is written to `CoreConfig.xml` and published in the cluster on the `takserver-inputs` Service. Nothing is published on a gateway.
- Each `allowFrom` entry becomes a UDS network rule for that port, and it admits everything it selects:
    - `remoteNamespace` with `remoteSelector` admits the pods with those labels in that namespace.
    - `remoteNamespace` alone admits every pod in that namespace.
    - Either one also needs `remoteServiceAccount`, the ServiceAccount those pods run as. The mesh checks identity, not labels, so without it any pod in the namespace would pass the mesh and only the NetworkPolicy would look at the labels. The render fails if it is missing.
    - `remoteCidr` admits every address in the range.
- With no `allowFrom`, no rule is written for the port and nothing outside the pod can reach it.
- The network rule decides who can connect. The input still requires a client certificate the server trusts.
- `protocol` is `tls` (default), `cottls`, `prototls` or `ssl`, the four transports TAK Server treats as TLS. `auth` is `x509` (default), `ldap` or `file`. Plaintext transports and anonymous authentication fail the render, as does a port the package already uses.

`coreConfig.network.connectors` adds web connectors on the API pods the same way: each is written to `CoreConfig.xml`, published in the cluster on the `takserver-connectors` Service, and opened only to its `allowFrom` peers, under the same rule as inputs: an entry that selects pods must name their `remoteServiceAccount`. A connector is always TLS; `tls` is not a setting. `clientAuth`, `enableAdminUI`, `enableWebtak`, `enableNonAdminUI` and `useFederationTruststore` are optional switches.

Two more groups of settings:

| Value | Default | Sets |
| --- | --- | --- |
| `coreConfig.auth.x509groups` | `true` | Read a user's groups from the client certificate |
| `coreConfig.auth.x509useGroupCache` and the other `x509useGroupCache*` switches, `x509groupsDefaultRDN`, `x509assignAdminAllGroups` | unset | Group handling for certificate logins |
| `coreConfig.security.tls.context` | `TLSv1.3` | `TLSv1.3` (which also negotiates 1.2) or `TLSv1.2` |
| `coreConfig.security.tls.ciphers` | unset | Cipher suites, comma-separated |
| `coreConfig.security.tls.enableOCSP`, `responderUrl` | unset | Check client certificates with OCSP |

- **Kept on by the package:** token authentication and revocation checking in `<auth>`, and the server's keystores, truststore and CRL in `<tls>`. They are not settings.
- **LDAP is not offered.** Users sign in through Keycloak, which can federate an LDAP directory itself, and an LDAP bind password would need a Secret the TAK pods are not given.

`coreConfig.sections` writes any CoreConfig section the chart does not already write: `async`, `citrap`, `cookie`, `docs`, `email`, `ferry`, `geocache`, `locate`, `logging`, `plugins`, `profile`, `vbm`, `webContent` and `xmpp`. Each is a map. A key that `CoreConfig.xsd` lists as an attribute becomes an attribute; a key it lists as a child element becomes that element, and a list gives one element per item.

```yaml
coreConfig:
  sections:
    vbm:
      enabled: true
      disableChatSharing: true
    webContent:
      accessFilter:
        - folder: maps
          group: ["Blue", "Red"]
```

The names come from `charts/takserver/files/config/coreconfig-schema.json`, which `.github/scripts/coreconfig-schema.py` generates from the `CoreConfig.xsd` in the `upstream/takserver` submodule: 27 sections, 187 element paths. The script also scans the server source and marks each attribute whose getter is never called. A name the schema does not define fails the render with its path, as do an attribute the server never reads, a value of the wrong type and a missing attribute the schema requires. Run the script again when the submodule moves; a test fails if the file is stale.

In a bundle, set them on the `uds-takserver-config` chart:

```yaml title="uds-bundle.yaml"
overrides:
  takserver:
    uds-takserver-config:
      values:
        - path: coreConfig.federation.outgoing
          value:
            - name: hub
              address: hub.example.com
              port: 9102
        - path: coreConfig.federation.federateCAs
          value:
            - fingerprint: "AB:CD:..."   # openssl x509 -noout -fingerprint -sha256 -in hub-ca.pem
              inboundGroups: ["__ANON__"]
              outboundGroups: ["__ANON__"]
```

- **Outgoing connections also need trust and a route.** The peer's CA must be in the federation truststore, and the namespace's network policy must allow egress to the peer (`additionalNetworkAllow`).
- **Listener ports are fixed.** Federation listens on 9000 (v1) and 9001 (v2); the Services and network policies name those ports.
- **A change takes effect when the TAK pods next start.** Updating the ConfigMap does not restart them; restart the `takserver-config`, `takserver-messaging`, `takserver-api` and `takserver-plugins` deployments.
- **Still fixed:** the database connection, the cluster and message-bus settings, the built-in inputs and connectors, and the keystore paths. They are the package's wiring. `coreConfig.sections` refuses the sections the chart writes for the same reason.
- **`coreConfig.sections` ends up in a ConfigMap.** Do not put a password there, such as the mail server's.
- **Not values because TAK Server ignores them.** TAK Server 5.7 loads the file without validating it, so two kinds of text in it have no effect, and neither is offered as a value:
  - Names its schema does not define, which the loader drops: the file's rate-limiting (`qos`) block and the repeater's `numDbConnections` and `connectionPoolAutoSize`.
  - Attributes the schema defines and the loader keeps, but whose getter no server code calls: `repository.primaryKeyBatchSize`, `subscription.reloadPersistent` and `dissemination.smartRetry`. The schema file records 32 such attributes across all sections, and `coreConfig.sections` refuses them.

  Every value in the table above was checked both ways: the rendered file was loaded with TAK Server's own loader and the setting read back, and the server source calls its getter.
- **Tested on a deployment.** The test bundle sets a non-default mission queue limit and a disabled outgoing connection, and `uds run test:coreconfig-values` checks both in the deployed file and reads the outgoing connection back from the server's API. `uds run test:coreconfig-inputs` adds two inputs and checks that a labeled pod in the allowed namespace completes a TLS handshake, that an unlabeled pod beside it cannot connect, and that an input with no `allowFrom` is unreachable.
- **Bad values fail the render.** A number that is not whole or is out of range, or a switch that is not `true` or `false`, stops Helm with the value's path.

## Pod scheduling

`tak.scheduling` sets where the API, messaging, config and plugins pods may run. Each field is written as the Kubernetes pod spec takes it:

```yaml title="scheduling-values.yaml"
tak:
  scheduling:
    nodeSelector:
      pool: tak
    tolerations:
      - key: dedicated
        operator: Equal
        value: tak
        effect: NoSchedule
    priorityClassName: tak-critical
```

- **Fields:** `nodeSelector`, `tolerations`, `affinity`, `topologySpreadConstraints` and `priorityClassName`. Any other field fails admission.
- **Who writes them:** the `takserver-workload` hook, because the TAK chart has no value for any of them. It owns the five fields on those four Deployments, so a field you leave out is removed.
- **What it does not cover:** Ignite, PostgreSQL, NATS and CloudTAK. Their pods are not changed by this value.
- **A change restarts the pods.** The fields are part of the pod template, so the four Deployments roll.

## Portal tiles and classification banners

The browser expose entries use `uds.dev/title` for their Portal titles, and each
supplies an icon in `uds.dev/icon`. The icons are drawn for this project and are
not upstream artwork: TAK Server's tile shows a letter T in a shield,
CloudTAK's a map, and the optional ATAK test device's viewer tile a phone with a
heading arrow. All three share one background color. Set `exposeAnnotations` on `uds-takserver-config`
or `uds-cloudtak` to add `portal.uds.dev/*` annotations or override the title and
icon. For example, a bundle override for the CloudTAK chart is:

```yaml title="CloudTAK Portal annotation override"
overrides:
  cloudtak:
    uds-cloudtak:
      values:
        - path: exposeAnnotations
          value:
            uds.dev/title: Operations map
```

Put this under the TAK package's `overrides` in your bundle. The TAK browser
entry accepts the same map under component `takserver`, chart
`uds-takserver-config`. These overrides apply to browser entries; the client
ports and health endpoint keep their hidden annotations.

UDS Core classification banners also work on these tenant-gateway browser
hosts. Configure them in Core following the
[classification banner guide](https://docs.defenseunicorns.com/core/how-to-guides/platform-features/enable-classification-banner/).

## Upstream chart values

This package uses the TAK chart as published. Nothing under `src/takserver-cluster/deployments/helm` is copied into this repo. `charts/takserver/` is only the UDS Package and the ConfigMaps that chart mounts. It is not a fork of the TAK templates.

The chart has no defaults file. `developer-values.yaml` in tag `5.7-RELEASE-14` is the example these overrides are measured against. Probes are hardcoded in the upstream Deployments (`api-readiness.sh`, `config-readiness.sh`, `messaging-readiness.sh`, and the Transmission Control Protocol (TCP) liveness ports). This repo does not replace those templates.

The readiness scripts read `/logs/takserver-api.log`, `/logs/takserver-config.log`, and `UserAuthenticationFile.xml`. Logback writes `logs/takserver-*.log` and the image working directory is `/`, so that path is `/logs/takserver-*.log`. The file is absent until the process gets past Ignite discovery. `cat: /logs/takserver-api.log: No such file or directory` is that startup window, or a container that just restarted. It is not a different log path.

### Java heap and memory limits

The cluster scripts set the heap with `-Xmx512m`, not `MaxRAMPercentage`, and the container limits leave room for metaspace and off-heap memory. [Memory sizing](memory-sizing.md) records the measurements behind each limit.

### Working directory and admin user

The image creates `/work` and ships an empty `UserAuthenticationFile.xml`. See [Authentication file and admin user](startup-order.md#authentication-file-and-admin-user).

### Overrides compared with the developer example

| Value | Developer example | This overlay | Why |
| --- | --- | --- | --- |
| `takserver.{api,messaging,config,plugins}.image` and `takserverDatabaseSetup.image` | `docker-devtest-local.artifacts.tak.gov/...` | `ghcr.io/jonathanagustin/uds-takserver/...` and `###ZARF_VAR_TAK_IMAGE_TAG###` | The example registry is private. These are the images built from the same tag. |
| `ignite.image` | tag `2.17.0` on the chart's tak.gov repository | this repo's `takserver-ignite` tag | Same Ignite version, built here. |
| `takserver.api.resources` and the messaging limits | request and limit 1 CPU and 8Gi | `values/common-values.yaml`: application programming interface (API) request 100m and 1Gi, limit 1 CPU and 1536Mi. Messaging request 50m and 1Gi; its own limit is ignored. `bundle/test-values.yaml`: API request 100m and 1Gi, limit 1 CPU and 1536Mi. Messaging request 50m and 1Gi; the template ignores its 500m CPU limit and copies the API limit | Steady working set on run 40174810574 was 911Mi (api) and 888Mi (messaging) at `-Xmx512m`. The messaging template copies the API memory limit. 1536Mi holds the 512m heap, metaspace, the 128MB off-heap cap, and UserManager. The pod was killed after running out of memory at its 1Gi cgroup limit. |
| `takserver.config.resources` | unset | common and test values: request 50m and 1Gi, limit 1 CPU and 1280Mi | Steady working set on that run was 750Mi at `-Xmx512m`. Config does not run UserManager. 1280Mi is that set plus about half again. |
| `takserver.plugins.resources.requests.cpu` | 1 | 50m in common values, 25m in test values. Admission sets memory request 320Mi and limit 512Mi by default (`PLUGINS_MEMORY_REQUEST`, `PLUGINS_MEMORY_LIMIT`) | The plugins template reads this CPU request and then uses the API CPU limit. It ignores plugin memory. The `takserver-workload` admission hook supplies the memory. Steady working set was 263Mi. The heap is `-Xmx128m`. |
| `ignite.replicaCount` | chart default 2 | 1 | A second Ignite pod does not fit next to the slim core. |
| `ignite.resources` | unset | common values: request 100m and 512Mi, limit 1 CPU and 1536Mi. test values: request 50m and 512Mi, limit 1 CPU and 1536Mi | Steady working set was 488Mi at `-Xmx512m`. 128m metaspace and a 384 MiB data region still have to fit: a 128 MiB region ran out of memory (`IgniteOutOfMemoryException`) during the API smoke test. 1536Mi is the limit those fit inside. |
| `ignite.serviceAccount.name` | `takserver-ignite` | `takserver-ignite` | Unchanged. The API, messaging, config, and plugins Deployments also use that account, and the Package allows those pod labels to reach the Kubernetes API. |
| `nats.replicaCount`, `nats.cluster`, `nats.config.cluster`, `nats.natsBox.enabled` | jetstream on, cluster on, 3 replicas, toolbox default on | 1 replica, clustering off, toolbox off | The toolbox crash-looped and blocked Helm. TAK does not use it. |
| `nats.container.merge.resources` and `nats.reloader.merge.resources` | unset | NATS: request 10m and 32Mi, limit 250m and 128Mi. Reloader: request 5m and 16Mi, limit 50m and 32Mi | The subchart sets none. Idle use at the end of the install test (`tests/usage.sh`) was at most 1m and 9Mi for NATS and 1m and 5Mi for the reloader. The limits leave room for message traffic the tests do not load. |
| `global.postgresql` and `postgresql.auth` | host, port, username, password, database | same, plus `postgresPassword` and the Bitnami username keys | Bitnami PostgreSQL 12.1.6 reads `auth.postgresPassword`. The mounted CoreConfig already points at `takserver-postgresql`. |
| `postgresql.image` | `docker.io/postgis/postgis:15-3.4` | `ghcr.io/jonathanagustin/uds-takserver/postgis:18-3.6` | PostgreSQL 18 and PostGIS 3.6.4, built here for amd64 and arm64. The entrypoint upgrades a PostgreSQL 15 volume. The upstream image is amd64 only. |
| `takserver.ingress.enabled` | false | false | Unchanged. The UDS Package exposes the same ports on the passthrough gateway. |
| `imagePullSecret`, `certConfigMapName`, `coreConfigMapName` | `reg-cred`, `cert-migration`, `core-config` | same | Unchanged. |
| `takIgniteConfigMapName` | unset in the example, required by the template | `tak-ignite-config` | The chart mounts `TAKIgniteConfig.xml` from this name. |

`values/upstream-values.yaml` is empty.

## The takserver-oidc module

The upstream chart has no values for init containers, probes, or the extra objects TAK needs on UDS. The Pepr module in `pepr/` adds them. Zarf deploys it into `pepr-system` before the upstream chart, so every TAK object is shaped when it is first stored. It has six capabilities, registered in `pepr/pepr.ts`. The name `takserver-oidc` is from when rendering the OIDC secret was its only job. It stays, because the name and the uuid in `pepr/package.json` name the webhooks and the watcher in a running cluster, and PodMonitor `takserver-oidc` selects pods by the uuid. A rename would replace them on upgrade. release-please sets the module version to the package release.

| Capability | What it does |
| --- | --- |
| `takserver-oidc-render` | Adds an init container to each new TAK pod. It renders the OIDC client secret and keystore password into `CoreConfig.xml`. The capability also swaps the `cert-migration` volume for Secret `takserver-certs`, and names the `metrics` port on the API and messaging pods. A pod it cannot prepare is rejected, not started unrendered. See [Single sign-on](sso.md#render-at-admission) |
| `takserver-workload` | Writes the startup order, probes, plugins memory (from `PLUGINS_MEMORY_REQUEST` and `PLUGINS_MEMORY_LIMIT`), pod scheduling (from `tak.scheduling`), and Ignite timeouts. It writes them onto the four TAK Deployments, the Ignite ConfigMap, and the Ignite StatefulSet. When the Deployments are Available, it creates ConfigMap `takserver-startup`. See [Startup order](startup-order.md) |
| `takserver-coredns` | Adds CoreDNS rewrites so `DOMAIN` hosts reach the right Istio gateway inside the cluster when `IN_CLUSTER_DNS` is true, and removes its existing rewrites when false. It does nothing when `kube-system/coredns-custom` does not exist. See [Networking](networking.md#in-cluster-dns) |
| `takserver-gateway-ca` | Copies the TAK certificate authority (CA) certificate to the tenant gateway's namespace, where the gateway DestinationRule points. The gateway uses it to verify TAK's certificate on 8447. See [Networking](networking.md#tenant-gateway-to-8447) |
| `takserver-cloudtak-admin` | Copies the TAK CA, the admin certificate and key, and the keystore password to the `cloudtak` namespace. CloudTAK uses them to connect to TAK. See [CloudTAK](cloudtak.md#tak-connection) |
| `takserver-takclient` | Asks TAK to sign each `TakClient` certificate through Basic enrollment, registers a file user with its groups, and writes a device Secret containing the certificate, key and ATAK data package. The reusable enrollment password stays in watcher-only `takserver/takclient-enrollment`. Deleting the resource revokes TAK's certificate-table row and disconnects its stream without requesting a restart. See [the device docs](atak-device.md#provisioning-device-certificates) |

The webhook covers only namespace `takserver`. It matches the four TAK pods by their `app` label. It matches the four Deployments, the Ignite ConfigMap, and the Ignite StatefulSet by name, through a `matchConditions` rule, because the upstream chart puts no `app` label on those objects. It fails closed, so while the module is down, Kubernetes refuses to create those pods and to create or update those objects. Other objects are not affected. `pepr/scripts/webhook-scope.ts` writes that scope.

The watcher runs the reconciles. It runs as its own ServiceAccount, `pepr-<uuid>-watcher`, and only that account can read Secrets, including the TAK CA key in `takserver-ca-key`. The admission pods run as `pepr-<uuid>` and can read no Secret. `pepr/scripts/rbac-scope.ts` writes both sets of Roles. The watcher's memory limit is 512Mi, because it caches every object it watches and was killed for running out of memory at 256Mi. `values/pepr-values.yaml` sets both. The unit tests are `pepr/capabilities/*.test.ts`.


To see which admission policies changed a messaging pod, list its annotations:

```bash
uds zarf tools kubectl get pods -n takserver -l app=takserver-messaging \
  -o custom-columns='NAME:.metadata.name,ANNOTATIONS:.metadata.annotations'
```

Look for `uds-core.pepr.dev/mutated` in the output.

## Single sign-on

`sso.enabled` registers Keycloak client `uds-takserver` and writes Secret `takserver-sso` with key `TAK_OIDC_CLIENT_SECRET`. The mounted `CoreConfig.xml` keeps that name as `${TAK_OIDC_CLIENT_SECRET}`. The upstream chart cannot add an init container. The `takserver-oidc` Pepr module adds one that runs `envsubst` into `/conf/CoreConfig.xml` on each config, messaging, API, and plugins pod when the pod is created.

The browser UI is tenant-gateway host `takserver` on port 8447. 8447 is a Transport Layer Security (TLS) connector, and the gateway connects to it over TLS. `api.web.backendTLS.enabled` (default `true`) controls that. See [Networking](networking.md). Ports 8443 and 8089 stay on client certificates. 8446 stays passthrough for enrollment. Authservice is not used.

Group `/UDS Core/Admin` in the token's `groups` claim is `ROLE_ADMIN`. Groups under `/TAK/` are the TAK groups. See [Single sign-on](sso.md).

## What the chart mounts

`charts/takserver/templates/prereqs.yaml` creates ConfigMaps `core-config` and `tak-ignite-config`, Secret `reg-cred`, and Exemption `takserver-db-setup` in `uds-policy-exemptions`. A pre-install Job creates ConfigMap `cert-migration` when that object is missing and publishes ConfigMap `ignite-extensions` from the jar in the `takserver-config` image. The image build produces that jar with `:takserver-cluster:igniteExtensions`. Zarf installs this chart before the upstream chart, because a manifest in the same component would run only after that chart finished. The upstream chart mounts those ConfigMaps and always sets `imagePullSecrets` to `reg-cred`.

The upstream `post-install-hook-postgres.yaml` Job is named `takserver-db-setup` and sets `proxy.istio.io/config` to `{ "holdApplicationUntilProxyStarts": true }`. There is no values key for that annotation. UDS `RestrictIstioSidecarOverrides` denied every pod the Job created, so the schema hook never ran and Helm hit its 15 minute deadline with the Job still `0/1`. The Exemption matches pods `^takserver-db-setup-.*` in the release namespace and allows only that policy.

Probes stay the upstream delays and ports. The messaging restarts on that run were the 1Gi OOM above, not the TCP liveness timing: the container exited about 15 seconds after UserManager started, before six liveness failures could accumulate.

`core-config` is the upstream cluster example. The Postgres URL is `jdbc:postgresql://takserver-postgresql:5432/cot` with user and password `postgres`. The chart mounts `CoreConfig.xml` read-only, so that URL is already substituted. `<cluster cacheConfig="false">` is set in that file. The TAK image registers the configuration continuous query only when `cacheConfig` is true, so a save on one node does not replace another node's file. See [Single sign-on](sso.md#render-at-admission).

## Certificates

The deploy-time Job generates the CA and certificates, and no key is stored in the repository. [Certificates](certificates.md) explains how they are created, stored, and renewed. The Secret and ConfigMap names are in [What the chart mounts](#what-the-chart-mounts).

## Metrics

The API and messaging images load the Prometheus Java Management Extensions (JMX) exporter javaagent 1.7.0 (`/opt/tak/metrics`). It serves Prometheus text over unencrypted Hypertext Transfer Protocol (HTTP) on 9100 at `/metrics`: the JVM collectors (`jvm_*`, `process_*`) and Tomcat's request and error counters (`tomcat_requestcount_total`, `tomcat_errorcount_total`, from `-Dserver.tomcat.mbeanregistry.enabled=true`). TAK's Spring configuration and Marti connectors are unchanged. 8443 still requires a client certificate. 9100 is not on a Service or a gateway. Config and plugins do not load the agent. The admission module names the container port `metrics` on the API and messaging pods, which is the port the Package PodMonitor scrapes.

## Monitoring

When the cluster has the `monitoring.coreos.com/v1` API, the config chart adds the dashboard, the Prometheus rules, the Loki rules, and PodMonitor `takserver-oidc`. The Package custom resource (CR) adds PodMonitors for the API and messaging pods and, when health checks are enabled, `tak-health`. Slim does not have that API, so none of those objects are rendered and the Package has no `monitor` block.

The CloudTAK chart adds alerts for its Deployment and its PostGIS StatefulSet:
scaling either to zero fires after two minutes, and one desired replica with no
available or ready pod fires after ten minutes. A container that restarts more
than three times in fifteen minutes raises a warning after five minutes.

`tak-health` exposes `tak_certificate_not_after_seconds` and
`tak_certificate_read_success` on `/metrics`. It reads only public
certificate files projected from `cert-migration`, and receives no server
private key or extra Kubernetes API permission. The `certificate` label says
which one:

| Label | File | Certificate |
| --- | --- | --- |
| `ca` | `ca.pem` | The deploy-time CA. |
| `server` | `takserver-stream.pem`, or `takserver.pem` while that file does not exist yet | The leaf the passthrough connectors on 8443, 8446 and 8089 serve. The chart issues that certificate itself for the streaming host name; `takserver.pem` keeps the one TAK's scripts first issued, which has a different expiry. |
| `web` | `takserver-web.pem` | The leaf the 8447 web connector serves to the tenant gateway. |

The certificate hook writes `takserver-stream.pem` and `takserver-web.pem`
each time it issues or renews a keystore. A release installed before the hook
wrote them gets them on its next upgrade; until then `server` reads
`takserver.pem` and `web` is not reported. The alerts fire after five minutes
below 30 days (warning) and 7 days (critical), including already expired
certificates. A malformed file, or a missing `ca.pem` or server file, raises
`TAKCertificateReadFailed` instead of silently retaining an old expiry
timestamp. Projected certificate updates are read on each scrape.

These metrics describe the generated certificate files. A custom connector
keystore must be monitored separately if it uses another certificate. The
tenant gateway's certificate still uses Core's `UDSProbeTLSExpiry*` alerts.
Setting `health.enabled=false` removes the expiry exporter and its alerts.

ConfigMap `takserver-dashboard` is labeled `grafana_dashboard: "1"` with annotation `grafana_folder: takserver`. The full bundle tells Grafana's sidecar to use that annotation. The dashboard is "TAK Server". JVM heap, garbage collection (GC), and HTTP rate read the TAK API and messaging scrape. Postgres ready, pod restarts, messaging replicas, and container memory read kube-state-metrics and cAdvisor, which the full bundle already scrapes.

PrometheusRule `takserver` defines `TAKAPITargetDown`, `TAKMessagingTargetDown`, `TAKDeploymentUnavailable`, `TAKJVMHeapHigh` (heap above 90% for 10 minutes), and `TAKPodRestartLoop`. The heap alert reads `jvm_memory_used_bytes` and `jvm_memory_max_bytes`. The two target-down rules fire after two minutes when `kube_deployment_spec_replicas == 0`. `TAKDeploymentUnavailable` fires after 10 minutes when spec replicas is 1 and no pods are available, giving normal restarts time to complete without paging. `tests/grafana-alerts.sh` verifies that the TAK and Pepr targets are up, scales `takserver-messaging` to 0, waits until Alertmanager reports `TAKMessagingTargetDown` active, writes `tests/.playwright/screenshots/tak-dashboard.png`, and scales the Deployment back to 1.

PodMonitor `takserver-oidc` selects the admission pods in `pepr-system` and scrapes Hypertext Transfer Protocol Secure (HTTPS) `/metrics` with `insecureSkipVerify`. The Package `monitor` block cannot set a scheme or TLS, and the generated Pepr chart's ServiceMonitor would select every admission controller in that namespace.

Postgres and NATS exporters are not enabled. This package does not build those images.

ConfigMap `takserver-loki-rules` is labeled `loki_rule: "1"`. The ruler alerts when a TAK pod logs `error pulling auth file` more than three times in five minutes. That string is the one the API log check already rejects.

## Logging

TAK writes its process log to stdout and to `/logs/takserver-*.log`. UDS Core's Vector and Loki collectors ship in the standard `core` package, not in `core-base` / `k3d-core-slim-dev`. This bundle does not add a second log agent. When the standard logging package is installed, Vector already tails pod stdout, which is the same stream `kubectl logs` reads. The test task requires a TAK startup line in that stream. It queries Loki only when a Loki Service is present.

In TAK Server `5.7-RELEASE-14`, `logback-spring.xml` attaches a console appender when the `consolelog` Spring profile is active, and the cluster API, messaging, and config scripts set that profile (`api,consolelog`, `messaging,consolelog`, `config,consolelog`). The same application lines are written to the rolling file for that process. A streaming client is `Set client for subscription` on messaging, and the callsign is in that line. `Removed Subscription` is the disconnect. The HTTP access logger, the database audit log, and the ESAPI logger use file appenders with `additivity` set to false, so those files stay under `/logs` and are not shipped to Loki. The queries for the lines that are shipped are in [Find TAK logs](data.md#find-tak-logs).

## Pod security

The upstream Deployments do not set `securityContext`, and the chart has no value for it. The images default to `USER 0`, and UDS Core's policy engine sets `runAsUser: 1000`, `runAsNonRoot: true` and drops all capabilities when each pod is admitted (see [Policy exemptions](justifications.md#non-root-user-and-writable-root-filesystem)). TAK and the cert scripts write `/certs`, `/logs`, `/conf`, and `/tmp`, which the image makes world-writable. Setting a read-only root filesystem would mean forking those Deployments. This package does not.

## Startup order

The four TAK Deployments start in a fixed order, and a pod is Ready only when its readiness script passes. [Startup order](startup-order.md) explains how and why.

## Data

Postgres is the Bitnami chart the upstream TAK chart installs in the `takserver` namespace. Database `cot`, user `postgres`, Service `takserver-postgresql:5432`. The password in the overlay is the upstream example value `postgres`. It is not a production secret. See [Data](data.md).

The chart renders `postgres-configuration`, but `pg_hba.conf` and `postgres.conf` are empty because the chart has no `extras/` files for them. Bitnami 12.1.6 does not mount that object. The package leaves the server on the chart defaults. See [Data](data.md).

The NATS toolbox is disabled in `values/common-values.yaml`.

## Related docs

- [Networking](networking.md)
- [Single sign-on](sso.md)
- [Architecture decisions](../adr/0001-record-architecture-decisions.md)
- [OAuth discovery](../adr/0004-tak-oauth-uses-openid-discovery.md)
- [Data](data.md)
- [Slim core boundaries](../adr/0005-slim-core-boundaries.md)
- [Prometheus monitors](../adr/0017-prometheus-monitors.md)
- [Adapting the upstream chart](../adr/0023-adapt-the-upstream-chart-with-pepr.md)
- [Values profiles](profiles.md)
