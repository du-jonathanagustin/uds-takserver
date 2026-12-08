# 28. Optional Garage file store for CloudTAK

Date: 2026-11-30

## Status

Proposed

## Context

ADR 9 deployed only CloudTAK's API and its PostGIS database, and left out the S3 store. Without a store, the CloudTAK features that keep files fail: attachments, profile files, data packages, and mission packages. Imports and uploaded basemaps also need CloudTAK's events worker and tile server.

CloudTAK reads four settings for a custom S3 endpoint: `ASSET_BUCKET`, `AWS_S3_Endpoint`, `AWS_S3_AccessKeyId`, and `AWS_S3_SecretAccessKey`. Upstream's compose file at `v13.112.3` runs Garage `v2.4.1` as that store. It keeps MinIO only as a legacy source for a one-time migration.

## Decision

The CloudTAK chart gains an optional `fileStore`, off by default.

- When `fileStore.enabled` is true, the chart deploys a single-node Garage as StatefulSet `cloudtak-garage`, with upstream's `garage.toml`. It generates the access key, the secret key, and Garage's RPC secret on first install, keeps them in Secret `cloudtak`, and passes CloudTAK the four settings.
- When `fileStore.external.endpoint` is set, Garage is not deployed and CloudTAK uses that store with credentials from a named Secret.
- Garage binds `0.0.0.0` by default, not upstream's `[::]`. With `[::]`, Garage `v2.4.1` exits with "Address family not supported by protocol" on a host without IPv6. `fileStore.bindAddress` sets it back for an IPv6-only cluster.
- The package carries `docker.io/dxflrs/garage:v2.6.0` (upstream's compose file uses `v2.4.1`; see the scan bullet below for why this is newer), which publishes amd64 and arm64, so an air-gapped deploy can enable the store. This follows the Velero node-agent image, which is also carried for a switch that is off by default.
- The image is referenced by tag, as every image in the package is: the strict scan's reference parser
  rejects a `tag@digest` reference (`invalid_image_reference`). When this was reviewed on 2026-11-30 the tag
  resolved to the multi-architecture index `sha256:9c96caa2612d3411acc5b0e6701fb238dbfba33e533a6d7d3d811a4b12d0d020`
  (amd64 `sha256:0d7c74fc8ca6fef68a5a941c0e7558c8b1e92ba3588fa7505400e1350456c796`,
  arm64 `sha256:2749e37137dae41459f49955e8082951f4a1ebea4e25d153182039f20a4b5974`).
- The Package adds one Egress and one Ingress rule on port 3900 between `cloudtak` and `cloudtak-garage`, or one egress rule to the external host.
- The test bundle enables the store, and `tests/cloudtak-file-store.sh` stores, reads back, and deletes an object from inside the CloudTAK container.

SeaweedFS and MinIO were not chosen. Garage is what upstream CloudTAK runs and tests against, and it is a single binary that runs as a non-root user with a read-only root filesystem.

## Consequences

- Attachments, profile files, data packages, and mission packages have somewhere to go when the store is on. Imports and uploaded basemaps still do not work, because the events worker and tile server are not deployed.
- The package grows by one third-party image, and by one more image pulled from Docker Hub when the package is created.
- Garage is licensed AGPL-3.0. The package redistributes its unmodified upstream image, which adds a second AGPL-3.0 component beside CloudTAK. The image is pulled as published and is not rebuilt here.
- The strict scan comparison has no baseline for a new image repository and fails explicitly for one, by design. The repository is declared in `.github/scan-new-repositories.txt`, which is the maintainer's acceptance of a standalone scan.
- **The Garage image cannot be vulnerability scanned.** `docker.io/dxflrs/garage:v2.4.1` is one layer holding one static binary (`/garage`) and no package database; `syft` 1.54.1 produces a CycloneDX document for it with no components, which the strict scan rejects as `empty_scan_catalog`. The repository is therefore also listed in `.github/scan-unscannable-repositories.txt`, and the Scan result reports it as NOT SCANNED, not as clean. CI will not tell anyone about a vulnerability in the Garage binary. The mitigation is manual: follow Garage's security releases and raise the pinned version. On 2026-12-08 a query of the crates in Garage's own `Cargo.lock` against OSV found 58 advisories for the `v2.4.1` tag and 25 for `v2.6.0` (a lockfile lists every feature and target, so these are possible exposures, not confirmed ones), which is why the pin is `v2.6.0`. The shipped binary has no embedded dependency list and no crate paths, so an image scan cannot see this. The strict scan therefore also scans a digest-pinned copy of the pinned tag's `Cargo.lock` (`.github/scan-lockfiles.txt`), reports its findings in place of NOT SCANNED, and a test fails when the image is bumped without the lockfile of its new tag. Grype's database matched 6 advisories in the `v2.6.0` lockfile where a query of OSV found 25, so the Scan result is a floor, not a full audit. The exception fails the Scan once the image gains a package catalog, so it is removed when it stops being needed. The repository owner accepted this exception on 2026-12-07. The alternatives were a wrapper image with a package catalog (more to build and maintain, and a rebuilt image is no longer the unmodified upstream one the AGPL bullet above relies on) or leaving the image out of the strict scan.
- A single-node Garage has no redundancy. Its volume needs backing up. The logical database dumps do not include stored files.
- Before this change was proposed, Garage was run locally in a container as user 1000 with a read-only root filesystem and no capabilities, using the config and key formats the chart renders. A 6 MiB multipart upload, a read, a list, and a delete succeeded with the client options CloudTAK sets, and an object survived a restart. The in-cluster path is checked by the install test, not locally.
- Resource requests for Garage are not measured on a cluster yet.
