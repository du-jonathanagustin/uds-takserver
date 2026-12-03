<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Use case: develop and test TAK integrations

A developer building a Team Awareness Kit (TAK) plugin, a client, or an
integration needs a real TAK Server with real sign-in and a real client, on a
laptop or in continuous integration (CI), that can be thrown away afterward.
This page explains how TAK Server on Unified Defense Stack (UDS) supports that,
what to set up, and where its limits are.

## How the package supports it

One task creates a local k3d cluster with UDS Core, deploys the package, creates
a Keycloak test user, and runs the test suite. You get the same gateways,
sign-in, and network policies as a real deployment.

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart LR
  task["uds run test-install"] --> cluster["k3d cluster with UDS Core"]
  cluster --> tak["TAK Server and CloudTAK"]
  tak --> tests["API, sign-in, and browser tests"]
  device["Optional: ATAK test device in a virtual machine"] -- "client certificate, port 8089" --> tak
  bench["Optional: load benchmark"] --> tak
```

An optional test device runs the Android Tactical Assault Kit (ATAK) app in a
virtual machine and connects like a phone, so a test can check that data reaches
a real client. A load benchmark measures the server under simulated clients.

![The ATAK test device's phone view at atak.uds.dev, with the callsign ATAK-DEVICE (TEST LOCATION)](../../docs-site/public/demo/screens/atak-device.webp)

[![Demo clip: ATAK-CIV in a KubeVirt VM connects to the same TAK Server with its client certificate](../../docs-site/public/demo/demo-clip-atak-device.jpg)](https://github.com/jonathanagustin/uds-takserver/releases/download/demo-run-46824494049-attempt-1/demo-clip-atak-device.mp4)

## What to set up

1. Follow the [tutorial](../tutorial.md) to create the cluster and sign in.
2. Point your integration at the endpoints in
   [Hosts and ports](../reference.md#hosts-and-ports). The admin certificate and
   CA are in Secret `takserver-certs`.
3. To test against a client, [connect the ATAK test device](../how-to/connect-atak-test-device.md).
4. To measure load, see [Benchmarks](../benchmarks.md).
5. When you finish, run `uds run cleanup` to delete the cluster.

## How to check it works

`uds run test-install` finishes without errors. Its API smoke test calls the
Marti API on 8443, 8447, and 8446, and streams a Cursor on Target (CoT) event on
8089. See [Testing](../reference.md#testing).

## Limits

- On k3d, host port 443 is the tenant gateway. Certificate endpoints need a
  port-forward to the passthrough gateway or a load balancer. See
  [Known limitations](../reference.md#known-limitations).
- The ATAK test device needs amd64 nodes with hardware virtualization (KVM).
  There is no arm64 build of it.
- The test user and its password exist only on the test cluster. Do not reuse
  them.

## Related documentation

- [ATAK test device](../atak-device.md)
- [Package reference: tasks](../reference.md#tasks)
- [CI workflows](../ci.md)
- [All use cases](../use-cases.md)
