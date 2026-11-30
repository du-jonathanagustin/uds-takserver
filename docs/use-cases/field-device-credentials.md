<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Use case: issue and revoke credentials for field devices

Devices in the field cannot use a browser sign-in. An operator needs to hand a
device its connection settings and certificate, and to cut off a device that is
lost. This page explains how TAK Server on Unified Defense Stack (UDS) supports
that, what to set up, and where its limits are.

## How the package supports it

You describe each device with a `TakClient` resource: its callsign and its Team
Awareness Kit (TAK) groups. The package asks TAK Server to sign a certificate
and writes a Secret that holds a data package, ready to import into the Android
Tactical Assault Kit (ATAK).

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart LR
  op["Operator applies a TakClient"] --> watcher["Package watcher"]
  watcher -- "asks TAK to sign" --> tak["TAK Server"]
  watcher --> secret["Secret with package.zip, client.pem, client.key, ca.pem"]
  secret -- "copy package.zip to the device" --> device["ATAK imports it"]
  device -- "client certificate, port 8089" --> tak
  del["Operator deletes the TakClient"] -- "revokes the certificate" --> tak
```

```yaml title="A TakClient for one device"
apiVersion: tak.uds.dev/v1alpha1
kind: TakClient
metadata:
  name: alpha-1
  namespace: takclients
spec:
  callsign: alpha-1
  groups:
    - Operators
```

Deleting the `TakClient` revokes the certificate, closes the device's streaming
connection, and rejects reconnects. Revoking a certificate that TAK issued does
not restart TAK Server.

The certificate comes from a certificate authority (CA) that the package creates
at install time. No key is stored in the repository or in an image.

## What to set up

1. [Deploy a signed release](../how-to/deploy-a-release.md).
2. Apply a `TakClient` for each device and import its data package. The steps
   are in [Provisioning device certificates](../atak-device.md#provisioning-device-certificates).
3. Make `takserver-stream.<domain>` reachable from the device. See
   [Hosts and ports](../reference.md#hosts-and-ports).

## How to check it works

`kubectl get takclient <name> -n takclients` shows `Ready` when the Secret
holds the data package. After the device imports it and connects, it appears in
TAK Server and on the CloudTAK map under its callsign.

## Limits

- The Secret holds the device's private key. Treat it like the device itself,
  and transfer the data package over a channel you trust.
- A person who signs in with a browser does not need a `TakClient`. CloudTAK
  enrolls a certificate for them at each sign-in.
- TAKX desktop is not verified against this package. Its guide is a
  compatibility checklist. See [Connect TAKX desktop](../how-to/connect-takx-desktop.md).

## Related documentation

- [Certificates](../certificates.md) explains how the CA is made and kept.
- [ATAK test device](../atak-device.md) describes the test device that uses the same path.
- [A command post and field teams share one map](command-post-and-field-teams.md)
- [All use cases](../use-cases.md)
