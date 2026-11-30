<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Architecture

This page explains what the TAK Server on UDS package is, what it contains, how
its parts connect, and how it is built and released. Read it to understand the
design before you deploy, or to find where a piece lives. It is an explanation,
not a procedure. To deploy, follow [Deploy a signed release](how-to/deploy-a-release.md)
or the [tutorial](tutorial.md). For hostnames, ports, and variables, see the
[package reference](reference.md) and [Configuration](configuration.md).

## Why this package exists

[TAK Server](https://github.com/TAK-Product-Center/Server) provides the services
that connect Team Awareness Kit (TAK) clients and exchange data. Running it on a
shared platform also needs identity integration, client certificates, gateways,
network rules, databases, and an upgrade process. Adding
[CloudTAK](https://github.com/dfpc-coe/CloudTAK) introduces a browser
application with its own database. Those pieces have to work together and stay
aligned as the deployment changes.

This package connects TAK Server and CloudTAK to
[UDS Core](https://docs.defenseunicorns.com/core/)'s Keycloak sign-in, gateways,
and default-deny networking on Defense Unicorns'
[Unified Defense Stack (UDS)](https://docs.defenseunicorns.com/). It supplies
deployment charts and configuration, uses TAK's certificate tooling at install
time, and includes database backup and recovery workflows. Operators get a
defined integration to deploy, test, and maintain alongside their other UDS
applications.

Zarf packages the application charts, container images, and deployment
configuration into a versioned artifact. This repository builds the TAK,
CloudTAK, and PostGIS images for amd64 and arm64, publishes signed release
packages with build provenance, and runs automated installation and upgrade
checks on k3d.

## What the package includes

- **Upstream TAK chart.** Zarf pulls the public TAK Server chart when it creates
  the package. A small config chart in `charts/takserver/` adds the UDS `Package`
  and the ConfigMaps the upstream chart mounts.
- **Keycloak single sign-on (SSO).** The UDS operator registers the Keycloak
  client, and TAK's own OpenID Connect client handles browser sign-in. Keycloak
  groups map to TAK roles and groups. See [Single sign-on](sso.md).
- **Certificates made at deploy time.** A pre-install Job runs TAK's
  `generateClusterCerts.sh`. No keys or keystores are in git or in any image.
  See [Certificates](certificates.md).
- **UDS networking.** The browser user interface (UI) goes through the tenant
  gateway. Traffic for the application programming interface (API), enrollment,
  and streaming goes through the passthrough gateway, including the standard TAK
  ports 8446 and 8089. NetworkPolicies are default-deny, with explicit
  per-workload rules. See [Networking](networking.md).
- **CloudTAK in the browser.** The optional `cloudtak` component, on by default,
  runs CloudTAK at `map.<domain>` with its own PostGIS database. Each Keycloak
  user gets their own TAK certificate. See [CloudTAK](cloudtak.md).
- **A real ATAK test device.** `atak/` runs Android Tactical Assault Kit for
  Civilian Use (ATAK-CIV), built from public source, in an Android virtual
  machine (VM) under KubeVirt. It connects to TAK over mutual Transport Layer
  Security (TLS) on 8089 like a field device. It is a separate package for amd64
  nodes with Kernel-based Virtual Machine (KVM). See [ATAK test device](atak-device.md).
- **Images built from source.** The six TAK images, CloudTAK, and PostGIS are
  built here for amd64 and arm64 and published to GHCR. Continuous integration
  (CI) tags each build by a hash of its inputs, so a pull request always tests
  its own images. See [Building the images](building.md).
- **Signed releases.** Each release package is signed keylessly with Sigstore,
  and its build provenance (SLSA v1, the Supply-chain Levels for Software
  Artifacts format) is attested in GHCR and attached to the GitHub release. See
  [Verify a release](how-to/verify-a-release.md).
- **Supply-chain checks.** CI runs Grype scans, software bills of materials
  (SBOMs), CodeQL, dependency review, and OpenSSF Scorecard. Renovate keeps
  dependencies current. See [CI workflows](ci.md).

## How the parts connect

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart TB
  browser["Browser"]
  atak["ATAK device: phone or KubeVirt test VM"]

  subgraph core["UDS Core"]
    tenant["Tenant gateway, port 443"]
    passthrough["Passthrough gateway: 443 SNI, 8446, 8089"]
    keycloak["Keycloak"]
  end

  subgraph tak["Namespace takserver"]
    web["TAK API and web UI: 8447, 8446, 8443"]
    messaging["TAK messaging, port 8089"]
    backing["PostgreSQL with PostGIS, Ignite, NATS"]
  end

  subgraph ct["Namespace cloudtak"]
    cloudtak["CloudTAK, port 5000"]
    ctdb["PostGIS"]
  end

  browser -- "takserver.domain" --> tenant
  browser -- "map.domain" --> tenant
  browser -. "sign-in" .-> keycloak
  atak -- "mutual TLS" --> passthrough
  tenant -- "re-encrypted TLS" --> web
  tenant --> cloudtak
  passthrough -- "8443, 8446" --> web
  passthrough -- "8089" --> messaging
  web --> backing
  messaging --> backing
  cloudtak -- "8443, 8447" --> web
  cloudtak -- "8089" --> messaging
  cloudtak --> ctdb
  web -. "OpenID Connect" .-> keycloak
  cloudtak -. "OpenID Connect" .-> keycloak
```

The TAK namespace runs in the Istio ambient mesh with default-deny
NetworkPolicies, and every flow above has an explicit allow rule from the UDS
`Package`. The browser UI is the only TAK path through the tenant gateway.
Certificate clients go through the passthrough gateway, so TLS ends at TAK Server
and TAK checks the client certificate itself.

Zarf installs the config chart (`charts/takserver/`) before the upstream chart.
The config chart creates the `core-config` and `tak-ignite-config` ConfigMaps
and the `reg-cred` Secret, and runs the pre-install Job that generates
certificates. The `takserver-oidc` Pepr module adds an init container to the
config, messaging, API, and plugins pods that writes the OpenID Connect (OIDC)
client secret into `CoreConfig.xml` before TAK Server starts.

For the hostnames and ports each box in the diagram uses, see
[Hosts and ports](reference.md#hosts-and-ports). For why traffic takes these
paths, read [Networking](networking.md).

## How the package is built and released

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart LR
  src["Public source: TAK, CloudTAK, PostGIS"] --> images["Multi-arch images in GHCR"]
  images --> pkg["uds zarf package create"]
  pkg --> bundle["Test bundle with UDS Core"]
  bundle --> deploy["uds deploy on k3d and the test suite"]
  pkg -- "release on main" --> sign["Keyless signature and SLSA provenance"]
  sign --> ghcr["GHCR takserver:version-upstream"]
```

Release Please opens a release pull request from the Conventional Commit titles.
Merging it tags the release, and `release.yaml` creates, signs, verifies, and
publishes the package for each architecture, then attests its provenance. To
check a published package, see [Verify a release](how-to/verify-a-release.md).

## Related documentation

- [Use cases](use-cases.md) shows what teams use the package for.
- [Networking](networking.md) and [Single sign-on](sso.md) explain the traffic
  and identity design.
- [Certificates](certificates.md) and [Startup order](startup-order.md) explain
  how TAK Server is brought up.
- [Policy exemptions](justifications.md) explains the UDS policy decisions.
- [Architecture decision records](../adr/0001-record-architecture-decisions.md)
  record why each choice was made.
