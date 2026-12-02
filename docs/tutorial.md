<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Tutorial: deploy TAK Server on a local test cluster

In this tutorial you build the Team Awareness Kit (TAK) Server package, deploy it
with Unified Defense Stack (UDS) Core on a
throwaway cluster on your own computer, and sign in to TAK Server and CloudTAK
through Keycloak. Most of the time is spent downloading images and waiting for
the deploy. You do not need an existing cluster, and nothing here touches one.

This tutorial is for learning how the pieces fit together. To deploy to a real
cluster, use [Deploy a release](how-to/deploy-a-release.md) instead.

## What you need

- A computer running Linux or macOS with at least 4 processor cores, 10 GiB of
  memory, and 40 GiB of free disk for Docker.
- [Docker](https://docs.docker.com/get-docker/) running, and `git`.
- The [UDS command-line interface (CLI)](https://github.com/defenseunicorns/uds-cli) and
  [k3d](https://k3d.io/). [Install the tools](how-to/install-the-tools.md)
  installs pinned versions of both and checks their checksums.
- `python3`, which the test task uses.

## Steps

1. Check that the tools are installed and Docker is running:

   ```bash
   uds version
   k3d version
   docker info --format '{{.ServerVersion}}'
   ```

   Each command prints a version. If one fails, [install the
   tools](how-to/install-the-tools.md) and try again.

2. Get the source, including the TAK Server submodule:

   ```bash
   git clone --recurse-submodules --shallow-submodules https://github.com/jonathanagustin/uds-takserver
   cd uds-takserver
   ```

3. Run the install test. It creates a k3d cluster with UDS Core, builds the
   Zarf package from the published images, deploys the package, creates a
   Keycloak test user, and runs the validation suite:

   ```bash
   uds run test-install
   ```

   The package build downloads container images from GHCR and Docker Hub, so the
   first run takes the longest. Wait for the task to finish without errors.

   [![Demo clip: UDS Core on a new k3d cluster, the Zarf package build, and the deploy](../docs-site/public/demo/demo-clip-deploy.jpg)](https://github.com/jonathanagustin/uds-takserver/releases/download/demo-run-44802574418-attempt-1/demo-clip-deploy.mp4)

   When the deploy is done, every UDS `Package` in the cluster is `Ready`:

   ![kubectl get packages lists the UDS Core packages, cloudtak and takserver, all Ready](../docs-site/public/demo/screens/packages-ready.webp)

4. Open `https://takserver.uds.dev/` in your browser. The test domain `uds.dev`
   points at your own computer, and the cluster serves it on port 443.

   Keycloak shows a sign-in page. Sign in as `doug` with the password
   `unicorn123!@#UN`. This user and password exist only on your test cluster.

   ![The Keycloak sign-in page that TAK Server redirects to](../docs-site/public/demo/screens/keycloak-sign-in.webp)

   TAK Server opens on its `/Marti/` page. You are signed in as an
   administrator, because `doug` belongs to the Keycloak group `/UDS Core/Admin`.

   ![The TAK Server metrics dashboard after a Keycloak sign-in](../docs-site/public/demo/screens/tak-dashboard.webp)

5. Open `https://map.uds.dev/`. CloudTAK signs you in with the same Keycloak
   session. On your first visit it asks for a callsign. Enter any name, and the
   map appears.

   ![CloudTAK asks a new user for a callsign on first sign-in](../docs-site/public/demo/screens/cloudtak-callsign.webp)

   ![The CloudTAK map after sign-in, with the callsign in the bottom left corner](../docs-site/public/demo/screens/cloudtak-user-map.webp)

   CloudTAK is now connected to the same TAK Server you opened in the previous
   step.

## What you did

You deployed one Zarf package, TAK Server and CloudTAK, onto a UDS Core cluster.
Keycloak handled both sign-ins, and the cluster's gateways and network
policies carried the traffic.

## Clean up

Delete the cluster and the package tarballs this tutorial created:

```bash
uds run cleanup
```

## Next steps

- To deploy to a real cluster, [deploy a release](how-to/deploy-a-release.md).
- To see how the parts connect, read [Architecture](architecture.md).
- To connect a field client, such as ATAK, [connect an ATAK test
  device](how-to/connect-atak-test-device.md) or set up [TAKX desktop](how-to/connect-takx-desktop.md).
- For every hostname and port the deployment exposes, see [Hosts and ports](reference.md#hosts-and-ports).
