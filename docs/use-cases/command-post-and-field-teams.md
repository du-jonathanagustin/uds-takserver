<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Use case: a command post and field teams share one map

An incident commander at a wildland fire, a search and rescue coordinator, or a
public-safety operations center needs to see where field teams are and to send
them a location or a message, without installing software on the command
post's computers. This page explains how TAK Server on Unified Defense Stack
(UDS) supports that, what to set up, and where its limits are. The situation is
an illustration. The package is checked by its automated tests on test clusters,
and it has not been validated in a field exercise.

## How the package supports it

Field teams run a Team Awareness Kit (TAK) client, such as the Android Tactical
Assault Kit (ATAK), on phones. Each device streams its position to TAK Server
with a client certificate on port 8089. The command post opens CloudTAK in a
browser at `map.<domain>`, signs in through Keycloak, and sees the same data.

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart LR
  subgraph field["Field"]
    phone["ATAK on a phone"]
  end
  subgraph post["Command post"]
    browser["Browser"]
  end
  subgraph cluster["UDS cluster"]
    passthrough["Passthrough gateway"]
    tenant["Tenant gateway"]
    tak["TAK Server"]
    cloudtak["CloudTAK map"]
    keycloak["Keycloak"]
  end
  phone -- "client certificate, port 8089" --> passthrough --> tak
  browser -- "map.domain" --> tenant --> cloudtak
  browser -. "sign-in" .-> keycloak
  cloudtak -- "the user's own certificate" --> tak
```

Data moves both ways. A device's position shows on the CloudTAK map, and a
marker or chat message sent from CloudTAK arrives on the device.

![The ATAK test device's position, labeled ATAK-DEVICE (TEST LOCATION), shown on the CloudTAK map](../../docs-site/public/demo/screens/cloudtak-atak-marker.webp)

![The TEST MARKER placed in CloudTAK, shown in ATAK on the test device](../../docs-site/public/demo/screens/atak-test-marker.webp)

[![Demo clip: the ATAK device's marker shows in CloudTAK, then a marker and a chat message sent from CloudTAK arrive on the device](../../docs-site/public/demo/demo-clip-sync.jpg)](https://github.com/jonathanagustin/uds-takserver/releases/download/demo-run-44802574418-attempt-1/demo-clip-sync.mp4)

Each person who signs in to CloudTAK gets a TAK certificate of their own, so TAK
Server sees the person and applies their TAK groups, not a shared account.

## What to set up

1. [Deploy a signed release](../how-to/deploy-a-release.md) onto a UDS Core
   cluster with the passthrough gateway.
2. [Give people access](../how-to/manage-access.md): add command-post staff to
   `/CloudTAK/Users` and to a TAK group, such as `/TAK/Operators_READ`.
3. Give each field device a certificate with a `TakClient`. See
   [Provisioning device certificates](../atak-device.md#provisioning-device-certificates).
   Put the device in the same TAK group as the people who should see it.
4. Make the streaming host reachable from the field. Devices connect to
   `takserver-stream.<domain>` through the passthrough gateway. See
   [Hosts and ports](../reference.md#hosts-and-ports).

## How to check it works

Sign in to `https://map.<domain>/` as a command-post user. A connected device
appears on the map under its callsign. To try this without a phone, [connect the
ATAK test device](../how-to/connect-atak-test-device.md), which shows up as
`ATAK-DEVICE (TEST LOCATION)`.

## Limits

- CloudTAK here provides the live map, Cursor on Target (CoT) data from TAK, and
  its admin pages. Features that store files, such as imports, attachments,
  uploaded basemaps, and data packages, need an S3 store that this package does
  not deploy. See [CloudTAK](../cloudtak.md#what-is-deployed).
- The default basemap is OpenStreetMap, fetched through a rate-limited tile
  proxy. For heavy use, use another provider or your own tile server. See
  [Basemap](../cloudtak.md#basemap).
- Resource requests are sized for a small development node. See
  [Known limitations](../reference.md#known-limitations).

## Related documentation

- [Several teams or agencies on one server](multiple-teams.md)
- [Issue and revoke credentials for field devices](field-device-credentials.md)
- [Architecture](../architecture.md) and [Networking](../networking.md)
- [All use cases](../use-cases.md)
