<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Use cases

This page lists what teams use TAK Server on Unified Defense Stack (UDS) for.
Each use case has its own page that explains how the package supports it, what
to set up, how to check it works, and where its limits are. Open the one that
matches your situation. You do not need to read them in order.

Every use case runs on the same deployment. What changes is who signs in, which
Team Awareness Kit (TAK) groups they belong to, and how their devices get
credentials. The situations are illustrations. The package is checked by its
automated tests on test clusters, and it has not been validated in a field
exercise.

| Use case | Who it is for | What it covers |
| --- | --- | --- |
| [A command post and field teams share one map](use-cases/command-post-and-field-teams.md) | Incident command, search and rescue, public-safety operations | Field devices stream positions, and a browser map shows and sends data |
| [Several teams or agencies on one server](use-cases/multiple-teams.md) | Multi-agency events, organizations with separate teams | Keycloak groups decide who administers, who uses the map, and which TAK groups each person sees |
| [Issue and revoke credentials for field devices](use-cases/field-device-credentials.md) | Operators who hand out and withdraw device access | A `TakClient` resource produces a data package, and deleting it revokes the certificate |
| [Disconnected and air-gapped sites](use-cases/air-gapped-sites.md) | Deployable kits and isolated networks | Verify a signed package, carry one file across, and deploy with no internet |
| [One application among many on a shared platform](use-cases/shared-platform.md) | Platform and security teams running UDS Core | Single sign-on, default-deny networking, monitoring, backups, and documented exemptions |
| [Develop and test TAK integrations](use-cases/develop-and-test.md) | Developers of plugins, clients, and integrations | A throwaway local cluster with real sign-in and an optional real client |

![The ATAK test device's position, labeled ATAK-DEVICE (TEST LOCATION), shown on the CloudTAK map](../docs-site/public/demo/screens/cloudtak-atak-marker.webp)

## What the package does not cover yet

- CloudTAK features that store files, such as imports, attachments, uploaded
  basemaps, and data packages. They need an S3 store that the package does not
  deploy. See [CloudTAK](cloudtak.md#what-is-deployed).
- Production sizing. Resource requests are sized for a small development node,
  and NATS runs as a single replica. See [Known limitations](reference.md#known-limitations).
- Verified TAKX desktop interoperability. See
  [Connect TAKX desktop](how-to/connect-takx-desktop.md).

## Related documentation

- [Architecture](architecture.md) shows what the package contains.
- [Package reference](reference.md) lists hosts, ports, and known limitations.
- The [overview trailer](https://jonathanagustin.github.io/uds-takserver/#ui-preview)
  shows civilian first-responder scenes with recorded CloudTAK mapping and sharing.
