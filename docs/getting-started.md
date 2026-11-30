<p align="center">
  <a href="https://github.com/jonathanagustin/uds-takserver/releases/latest"><img src="https://jonathanagustin.github.io/uds-takserver/badges/release.svg" alt="Release"></a>
  <a href="https://github.com/jonathanagustin/uds-takserver/actions/workflows/test.yaml"><img src="https://github.com/jonathanagustin/uds-takserver/actions/workflows/test.yaml/badge.svg?branch=main" alt="Test"></a>
  <a href="https://securityscorecards.dev/viewer/?uri=github.com/jonathanagustin/uds-takserver"><img src="../docs-site/public/badges/openssf-scorecard.svg" alt="OpenSSF Scorecard"></a>
  <a href="https://www.bestpractices.dev/projects/15775"><img src="https://www.bestpractices.dev/projects/15775/badge" alt="OpenSSF Best Practices"></a>
  <a href="https://github.com/jonathanagustin/uds-takserver/blob/main/LICENSE"><img src="../docs-site/public/badges/license.svg" alt="License: GPL-3.0-only"></a>
</p>

Start here. This page routes you to the right guide for TAK Server and CloudTAK
on [Defense Unicorns’](https://defenseunicorns.com/) [Unified Defense Stack (UDS)](https://docs.defenseunicorns.com/).
It does not hold the instructions itself. Each guide it links to stands on its
own, so you can open any of them directly.

## Choose what you need to do

| I want to | Go to |
| --- | --- |
| Try the package on my own computer and sign in | [Tutorial: deploy on a local test cluster](tutorial.md) |
| Deploy a release onto a real UDS Core cluster | [Deploy a signed release](how-to/deploy-a-release.md) |
| Check a release before I deploy it | [Verify a release](how-to/verify-a-release.md) |
| Install the UDS CLI and k3d | [Install the tools](how-to/install-the-tools.md) |
| Upgrade an existing 0.6 install | [Upgrade from 0.6 to 0.7](how-to/upgrade-from-0-6.md) |
| Back up and restore the databases | [Back up and restore](how-to/backup-and-restore.md) |
| Look up a hostname, port, or variable | [Package reference](reference.md) and [Configuration](configuration.md) |
| See what teams use it for, and whether it fits | [Use cases](use-cases.md) |
| Understand how the parts connect | [Architecture](architecture.md) |

<details>
<summary>Contents</summary>

- [What's included](#whats-included)
- [Install](#install)
- [Usage](#usage)
- [Demo](#demo)
- [Verify a release](#verify-a-release)
- [Architecture](#architecture)
- [Access](#access)
- [Configuration](#configuration)
- [Documentation](#documentation)
- [Security](#security)
- [Contributing](#contributing)
- [Code of conduct](#code-of-conduct)
- [License](#license)

</details>

## What's included

The package connects TAK Server and CloudTAK to UDS Core's Keycloak sign-in,
gateways, and default-deny networking. It includes the upstream TAK chart,
single sign-on, certificates made at deploy time, UDS networking, CloudTAK in the
browser, an optional ATAK test device, images built from source, signed releases,
and supply-chain checks. [Architecture](architecture.md) describes each part and
how they connect.

## Install

Choose the route that matches where you want TAK Server to run.

### Deploy a release

To install a published package onto a cluster that already runs UDS Core, follow
[Deploy a signed release](how-to/deploy-a-release.md). It covers verifying the
package, deploying it directly or from a UDS bundle, and checking that the
`Package` reports `Ready`. The tools you need are in
[Install the tools](how-to/install-the-tools.md).

### Quick start

To create a throwaway k3d cluster, deploy the package, and sign in to TAK Server
and CloudTAK, follow the [tutorial](tutorial.md). The one command that does the
work is `uds run test-install`.

[Watch the deployment walkthrough](#deploy).

### Upgrade from 0.6

To upgrade an existing 0.6 install, which also moves both databases from
PostgreSQL 15 to 18, follow [Upgrade from 0.6 to 0.7](how-to/upgrade-from-0-6.md).
It lists what changes on an existing install, and covers preparation, deployment,
verification, and rollback.

## Usage

`uds run --list` lists the build, deploy, test, and cleanup tasks. The
[task table](reference.md#tasks) describes the main ones. After you deploy, use
[Hosts and ports](reference.md#hosts-and-ports) to choose a browser or
certificate endpoint, and [Configuration](configuration.md) for package variables.

## Demo

[Watch the overview trailer](https://jonathanagustin.github.io/uds-takserver/#ui-preview): civilian first-responder scenes combined with recorded CloudTAK mapping and sharing on TAK Server.

### Deploy

Build the Zarf package, bundle it with UDS Core, deploy it, sign in through Keycloak, and connect a real ATAK device. 4 min.

https://github.com/user-attachments/assets/7d727d39-b4f1-4251-b440-57c7799c51d1

<details>
<summary>Chapters</summary>

- 0:03 UDS Core (Slim) on a New k3d Cluster
- 0:18 Build the Zarf Package
- 0:33 Bundle the Package with UDS Core
- 0:44 Deploy the Bundle
- 1:03 Package Ready
- 1:22 Sign In through UDS SSO
- 1:50 CloudTAK for Regular Users
- 2:27 A Real ATAK Device on the Same Server

</details>

### Operate and Trust

Air-gapped install, policy at work, CloudTAK and ATAK in sync, security defaults, upgrades, and self-healing. 5 min.

https://github.com/user-attachments/assets/2773b517-9793-45b9-811b-147ce0671d69

<details>
<summary>Chapters</summary>

- 0:03 Air-Gapped Install
- 0:43 Policy at Work
- 1:04 CloudTAK and ATAK in Sync
- 2:30 Secure by Default
- 3:13 Upgrades from the Last Signed Release
- 4:10 Footprint and Self-Healing
- 4:42 What This Does Not Prove

</details>

## Verify a release

Each release package is signed keylessly, and its build provenance is attested.
[Verify a release](how-to/verify-a-release.md) has the signature, provenance,
image, and bundle checks. Both checks must succeed before you deploy.

## Architecture

[Architecture](architecture.md) explains what the package contains, how browsers
and TAK clients reach TAK Server and CloudTAK through the UDS Core gateways, and
how the package is built and released.

## Access

[Hosts and ports](reference.md#hosts-and-ports) lists every hostname, gateway,
and service port, and how browser sign-in and TAK client certificates work.

## Configuration

[Configuration](configuration.md) lists the package variables, package values,
and what the config chart mounts. [Values profiles](profiles.md) has the named
`small` and `production` overlays.

## Documentation

| Doc | Type | Covers |
| --- | --- | --- |
| [Tutorial](tutorial.md) | Tutorial | Deploy on a local test cluster and sign in |
| [How-to guides](how-to/deploy-a-release.md) | How-to | Deploy, verify, upgrade, give people access, back up and restore, and connect clients and devices |
| [Package reference](reference.md) | Reference | Hosts and ports, tasks, supported architectures, testing, repository layout, and known limitations |
| [Configuration](configuration.md) | Reference | Zarf variables, package values, the values overlay, and what the chart mounts |
| [CloudTAK](cloudtak.md) | Reference | The browser map client: image, sign-in, TAK connection, rules, and limits |
| [ATAK test device](atak-device.md) | Reference | ATAK-CIV in a KubeVirt VM, its certificate, and its test location |
| [Data](data.md) | Reference | PostgreSQL, backup and restore, and how to find TAK logs |
| [Values profiles](profiles.md) | Reference | The `small` and `production` values overlays and how to apply them |
| [Use cases](use-cases.md) | Explanation | What teams use the package for, one page for each use case |
| [Architecture](architecture.md) | Explanation | What the package contains and how the parts connect |
| [Networking](networking.md) | Explanation | Gateway exposure, standard TAK ports, and the NetworkPolicy allow list |
| [Single sign-on](sso.md) | Explanation | Keycloak client, group mapping, and certificate enrollment |
| [Certificates](certificates.md) | Explanation | How the CA and certificates are made and kept |
| [Startup order](startup-order.md) | Explanation | How TAK Server's components start in order |
| [Policy exemptions](justifications.md) | Explanation | Every UDS policy exemption, why it exists, and the package requirements not met yet |
| [Decisions](../adr/) | Explanation | Architecture decision records, from certificates at deploy time to the ATAK device |
| [Building the images](building.md), [CI workflows](ci.md), [Benchmarks](benchmarks.md) | Project | How the images, tests, and benchmarks are built |

## Security

Report vulnerabilities through a private GitHub security advisory. See [SECURITY.md](../SECURITY.md).

## Contributing

Questions and bug reports are welcome in [GitHub issues](https://github.com/jonathanagustin/uds-takserver/issues), and pull requests are accepted. See [CONTRIBUTING.md](../CONTRIBUTING.md) for coding standards and the test policy. Pull request titles follow [Conventional Commits](https://www.conventionalcommits.org/), which [Release Please](https://github.com/googleapis/release-please) uses for releases. [Renovate](https://docs.renovatebot.com/) opens dependency updates, with major versions in their own pull requests.

## Code of conduct

Contributors follow the [Contributor Covenant 2.1](../CODE_OF_CONDUCT.md). Report conduct violations through the private channel in [SECURITY.md](../SECURITY.md).

## License

Copyright © 2026 uds-takserver authors.

[GPL-3.0-only](../LICENSE). TAK Server, which the TAK images are built from, is also GPL-3.0. CloudTAK, which the `cloudtak` image is built from, is AGPL-3.0. ATAK-CIV, used only for the test device, is GPL-3.0. [Licensing and export information](licensing.md) lists every component's license and source.
