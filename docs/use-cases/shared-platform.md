<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Use case: one application among many on a shared platform

A platform team runs Unified Defense Stack (UDS) Core for several applications
and needs TAK Server to follow the same rules as the rest: single sign-on,
default-deny networking, monitoring, backups, and a record of every policy
exception. This page explains how the package supports that, what to set up, and
where its limits are.

## How the package supports it

| Platform concern | What the package does |
| --- | --- |
| Identity | TAK Server and CloudTAK sign people in through UDS Core's Keycloak. Keycloak groups decide roles and Team Awareness Kit (TAK) groups |
| Network | Network policies deny by default, with an explicit rule for each flow. Browsers use the tenant gateway, and certificate clients use the passthrough gateway |
| Monitoring | On a full UDS Core, the package adds the Grafana dashboard "TAK Server", Prometheus and Loki alert rules, and uptime probes |
| Backup | Scheduled database dumps, and optional file-system backup of the database volumes with Velero |
| Policy | Every UDS policy exemption is listed with its reason, and a check fails when one is undocumented |
| Supply chain | Signed release packages with build provenance, SBOMs, and image scans |

![A pod that TAK's network policy does not allow fails to connect to the streaming port](../../docs-site/public/demo/screens/network-policy-blocks-8089.webp)

![The TAK Server Grafana dashboard](../../docs-site/public/demo/screens/tak-dashboard.webp)

[![Demo clip: what UDS admission changed on a TAK pod, and the one exemption the package needs](../../docs-site/public/demo/demo-clip-policy.jpg)](https://github.com/jonathanagustin/uds-takserver/releases/download/demo-run-44802574418-attempt-1/demo-clip-policy.mp4)

The monitoring objects render only when the cluster has the monitoring API, so a
slim UDS Core gets none of them. The dump CronJobs render when
`backup.dump.enabled` is true, which the full bundle sets.

## What to set up

1. [Deploy a signed release](../how-to/deploy-a-release.md) from your UDS bundle,
   with the keyless verification block.
2. [Give people access](../how-to/manage-access.md) with Keycloak groups.
3. Turn on backups and test a restore. Follow
   [Back up and restore](../how-to/backup-and-restore.md).
4. Choose resource limits for your nodes. See [Values profiles](../profiles.md).
5. Review the exemptions against your own policy. See
   [Policy exemptions](../justifications.md).

## How to check it works

[Check uptime probes and Portal tiles](../how-to/check-uptime-and-portal.md)
confirms that Core generated the probes, Prometheus reports their targets as
up, and Portal shows the browser tiles to the intended users.

## Limits

- Resource requests are sized for a small development node, and NATS runs as a
  single replica. Production sizing and storage are not tuned yet. See
  [Known limitations](../reference.md#known-limitations).
- The default Velero backup covers API objects only. The database files need the
  dumps or file-system backup. See [Data](../data.md#backup).
- UDS Core's policy engine runs the TAK pods as user 1000. The root filesystem
  stays writable, because the upstream chart has no setting for it. See
  [Policy exemptions](../justifications.md#non-root-user-and-writable-root-filesystem).

## Related documentation

- [Architecture](../architecture.md) and [Networking](../networking.md)
- [Configuration](../configuration.md) lists the monitoring objects and alerts.
- [Disconnected and air-gapped sites](air-gapped-sites.md)
- [All use cases](../use-cases.md)
