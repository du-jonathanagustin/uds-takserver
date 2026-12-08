# Deploy a signed release onto UDS Core

Deploy a published Team Awareness Kit (TAK) Server and CloudTAK package onto a
cluster that already runs Unified Defense Stack (UDS) Core. Use this to install a release on a real cluster. To try the
package on your own computer first, follow the
[tutorial](../tutorial.md).

## What you'll accomplish

Verify a release package, deploy it, either directly with Zarf or from a UDS
bundle, and confirm that UDS reports the TAK Server package as ready.

## Prerequisites

- A cluster that runs UDS Core with the passthrough gateway enabled. The
  `core-base` `1.16.0-upstream` package with its optional
  `istio-passthrough-gateway` component provides it. The test bundle,
  [`bundle/uds-bundle.yaml`](../../bundle/uds-bundle.yaml), shows the pairing.
- The [UDS command-line interface (CLI)](install-the-tools.md), which includes Zarf, and access to the
  cluster with the intended context selected.
- Network access to `ghcr.io`, or a mirror of the package for a disconnected
  cluster.
- A release version to deploy. Choose one from the
  [releases page](https://github.com/jonathanagustin/uds-takserver/releases).

## Before you begin

Release packages are published to
`oci://ghcr.io/jonathanagustin/uds-takserver/takserver:<version>-upstream`, with
one artifact for each architecture. Deploying onto an existing TAK install
upgrades it. To upgrade from 0.6, which also migrates PostgreSQL 15 to 18, follow
[Upgrade from 0.6 to 0.7](upgrade-from-0-6.md) instead. Back up the databases
and certificates first as [Back up and restore](backup-and-restore.md) describes.

## Steps

1. [Verify the release signature and build provenance](verify-a-release.md) for
   the version and architecture you will deploy. Continue only when both checks
   succeed.

2. Deploy the package. Choose one route.

   **Directly onto a cluster that already runs UDS Core:**

   ```bash title="Deploy the package"
   VERSION=1.10.0 # x-release-please-version
   uds zarf package deploy "oci://ghcr.io/jonathanagustin/uds-takserver/takserver:${VERSION}-upstream" --confirm
   ```

   Add `--architecture amd64` or `--architecture arm64` when the cluster's
   architecture differs from the machine you deploy from.

   **From a UDS bundle alongside UDS Core:** add the package to the bundle with
   the verification block. The verification page has the block to copy, and
   `ref` is the version you verified followed by `-upstream`:

   ```yaml title="uds-bundle.yaml"
     - name: takserver
       repository: ghcr.io/jonathanagustin/uds-takserver/takserver
       ref: <version>-upstream
       keylessVerification:
         certificateIdentityRegexp: "^https://github\\.com/jonathanagustin/(uds-k3d-takserver|uds-takserver)/\\.github/workflows/release\\.yaml@refs/(tags/v[0-9]+\\.[0-9]+\\.[0-9]+|heads/main)$"
         certificateOIDCIssuer: https://token.actions.githubusercontent.com
   ```

   Then create and deploy the bundle with `uds create` and `uds deploy`.

3. Change a package variable only if you need to. `DOMAIN` defaults to
   `uds.dev`. [Configuration](../configuration.md#values) lists every variable
   and the package value that overrides it.

## Verification

Check that UDS finished configuring the package:

```bash title="Check the package phase"
uds zarf tools kubectl get package takserver -n takserver
```

The phase should show `Ready`. Then open `https://takserver.<domain>/` and
`https://map.<domain>/`, where `<domain>` is your `DOMAIN`, and sign in through
Keycloak. [Hosts and ports](../reference.md#hosts-and-ports) lists every
endpoint. A client that connects with a certificate uses the passthrough gateway,
which a k3d cluster does not expose on the host. See
[Networking](../networking.md) to reach it.

## Troubleshooting

### The package does not become Ready

**Problem:** `get package` shows a phase other than `Ready`.

**Symptom:** The phase stays at something other than `Ready` after the deploy finishes.

**Solution:** Check the TAK pods with `uds zarf tools kubectl get pods -n takserver`
and read the logs of any pod that is not running. For probes and Portal tiles,
see [Check uptime and the UDS Portal](check-uptime-and-portal.md).

### Verification fails

**Problem:** A signature or provenance check fails.

**Symptom:** `uds zarf package verify` or `gh attestation verify` exits with an
error.

**Solution:** Confirm that the version, architecture, and signing identity match
the release. Do not deploy a package that fails verification.

## Related documentation

- [Verify a release](verify-a-release.md)
- [Tutorial: deploy on a local test cluster](../tutorial.md)
- [Architecture](../architecture.md) shows what the package installs.
- [Configuration](../configuration.md) and [Values profiles](../profiles.md)
- [Package migration](../package-migration.md) covers releases published under an
  earlier registry namespace.
