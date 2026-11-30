<p align="center">
  <a href="https://github.com/jonathanagustin/uds-takserver/releases/latest"><img src="https://jonathanagustin.github.io/uds-takserver/badges/release.svg" alt="Release"></a>
  <a href="https://github.com/jonathanagustin/uds-takserver/actions/workflows/test.yaml"><img src="https://github.com/jonathanagustin/uds-takserver/actions/workflows/test.yaml/badge.svg?branch=main" alt="Test"></a>
  <a href="https://securityscorecards.dev/viewer/?uri=github.com/jonathanagustin/uds-takserver"><img src="docs-site/public/badges/openssf-scorecard.svg" alt="OpenSSF Scorecard"></a>
  <a href="https://www.bestpractices.dev/projects/15775"><img src="https://www.bestpractices.dev/projects/15775/badge" alt="OpenSSF Best Practices"></a>
  <a href="https://github.com/jonathanagustin/uds-takserver/blob/main/LICENSE"><img src="docs-site/public/badges/license.svg" alt="License: GPL-3.0-only"></a>
</p>

# TAK Server on UDS

**Share a map between TAK devices and web browsers.**

[Watch the demo](https://jonathanagustin.github.io/uds-takserver/#ui-preview) | [Get started](https://jonathanagustin.github.io/uds-takserver/getting-started/) | [Latest release](https://github.com/jonathanagustin/uds-takserver/releases/latest)

https://github.com/user-attachments/assets/0643628a-e255-4ca2-8f91-9e6eb42a719b

TAK Server on [Defense Unicorns’ Unified Defense Stack (UDS)](https://docs.defenseunicorns.com/) brings applications, identity, networking, security, and operations together in one integrated environment. [TAK Server](https://github.com/TAK-Product-Center/Server) provides the services that connect Team Awareness Kit (TAK) clients and exchange data. Deploying it on a shared platform also requires identity integration, client certificates, gateways, network rules, databases, and an upgrade process. Adding [CloudTAK](https://github.com/dfpc-coe/CloudTAK) introduces a browser application and its own database. Those pieces need to work together and stay aligned as the deployment changes.

This package connects TAK Server and CloudTAK to [UDS Core](https://docs.defenseunicorns.com/core/)'s Keycloak sign-in, gateways, and default-deny networking. It supplies deployment charts and configuration, uses TAK's certificate tooling at install time, and includes database backup and recovery workflows. Operators get a defined integration to deploy, test, and maintain alongside their other UDS applications.

Zarf packages the application charts, container images, and deployment configuration into versioned artifacts. This repository builds the TAK, CloudTAK, and PostGIS images for amd64 and arm64, publishes signed release packages with build provenance, and includes automated installation and upgrade checks on k3d. Deploy a published package onto an existing UDS Core cluster, or use the local test environment to develop and validate changes. The operating guides cover certificates, sign-in, network access, backup and restore, resource profiles, and the optional Android ATAK test device.

## Install

- [Deploy to an existing UDS Core cluster](https://jonathanagustin.github.io/uds-takserver/getting-started/#deploy-a-release)
- [Try it on a local cluster](https://jonathanagustin.github.io/uds-takserver/getting-started/#quick-start)

## Verify a release

[Check the package signature and see how the package was built](https://jonathanagustin.github.io/uds-takserver/getting-started/#verify-a-release).

## Documentation

Find setup, configuration, backup and restore, and upgrade guides on the [docs site](https://jonathanagustin.github.io/uds-takserver/).

[Contributing](CONTRIBUTING.md) | [Security](SECURITY.md) | [Code of conduct](CODE_OF_CONDUCT.md) | [GPL-3.0-only](LICENSE)
