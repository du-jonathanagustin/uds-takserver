<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Use case: disconnected and air-gapped sites

A site with no internet connection, such as a deployable kit or an isolated
network, needs TAK Server installed from media that was checked before it was
carried in. This page explains how TAK Server on Unified Defense Stack (UDS)
supports that, what to set up, and where its limits are.

## How the package supports it

Zarf puts the charts, the container images, and their software bills of
materials (SBOMs) into one package file for each architecture. At deploy time
the cluster pulls images from its own in-cluster Zarf registry, not from the
internet.

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart LR
  subgraph connected["Connected machine"]
    ghcr["Release in GHCR"] --> verify["Verify signature and provenance"]
    verify --> pull["Pull the package to a file"]
  end
  pull -- "carry the file across" --> deploy
  subgraph site["Disconnected site"]
    deploy["Deploy the package file"] --> registry["In-cluster Zarf registry"]
    registry --> pods["TAK Server and CloudTAK pods"]
  end
```

The package is signed, and its build provenance is attested, so you can verify
it on a connected machine before you carry it in. Continuous integration also
installs the package on a cluster whose nodes are blocked from the internet, to
check that nothing is pulled at deploy time.

[![Demo clip: the package is one file, TAK images come from the in-cluster Zarf registry, and the SBOMs are inside the package](../../docs-site/public/demo/demo-clip-airgap.jpg)](https://github.com/jonathanagustin/uds-takserver/releases/download/demo-run-46824494049-attempt-1/demo-clip-airgap.mp4)

![TAK pods with image references rewritten to the in-cluster Zarf registry](../../docs-site/public/demo/screens/zarf-registry-images.webp)

## What to set up

1. On a connected machine, [verify the release](../how-to/verify-a-release.md)
   for the architecture of the disconnected cluster.
2. Pull the package to a file, naming the architecture:

   ```bash title="Pull the package to a file"
   VERSION=1.10.0 # x-release-please-version
   uds zarf package pull "oci://ghcr.io/jonathanagustin/uds-takserver/takserver:${VERSION}-upstream" -a amd64
   ```

3. Carry the file to the site and deploy it with `uds zarf package deploy <file> --confirm`
   onto a cluster that already runs UDS Core with the passthrough gateway.
   [Deploy a signed release](../how-to/deploy-a-release.md) covers the checks
   after the deploy.
4. Turn off the default basemap, because the cluster cannot reach its tile host.
   Set `basemap.enabled: false` on chart `uds-cloudtak`. See
   [Basemap](../cloudtak.md#basemap).

## How to check it works

The `Package` reports `Ready`, and the TAK pods' image references point at the
in-cluster registry. [Airgap validation](../justifications.md#airgap-validation)
describes what the automated check blocks and what it proves.

## Limits

- UDS Core itself must already be on the disconnected cluster. This package does
  not carry it.
- With the basemap off, the CloudTAK map has no background tiles until you add a
  tile source the site can reach. Uploaded basemaps require CloudTAK's tile
  service as well as object storage. This package does not deploy the tile service.
- The ATAK test device is a separate package and is not part of this file.

## Related documentation

- [Verify a release](../how-to/verify-a-release.md)
- [Policy exemptions: airgap validation](../justifications.md#airgap-validation)
- [Architecture](../architecture.md)
- [All use cases](../use-cases.md)
