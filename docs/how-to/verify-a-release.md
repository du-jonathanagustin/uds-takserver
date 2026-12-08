# Verify a release's signature and provenance

Check that a Team Awareness Kit (TAK) Server release package was signed by this repository's release
workflow, and that its build provenance is genuine, before you deploy it. Do this
for each architecture you deploy.

## What you'll accomplish

Verify the keyless Sigstore signature of a release package, verify its
Supply-chain Levels for Software Artifacts (SLSA) v1 build provenance, and optionally verify a container image or demo video. Make the
same signature check part of your bundle.

## Prerequisites

- The [Unified Defense Stack (UDS) command-line interface (CLI)](install-the-tools.md), which includes Zarf.
- The [GitHub CLI](https://cli.github.com/) for the provenance check.
- Network access to `ghcr.io` and the public Sigstore transparency log.
- The release version and architecture you plan to deploy.

## Before you begin

Each release package is signed keylessly by `.github/workflows/release.yaml` on
`main`, and the signature is recorded in the public Sigstore transparency log.
The package index also carries signed SLSA v1 build provenance in GHCR and in the
repository's attestations. Set `VERSION` to the release you will deploy. The
examples use `1.4.5`.

## Steps

1. Verify the package signature, once for each architecture (`amd64` or `arm64`):

   ```bash title="Verify the package signature"
   VERSION=1.10.0 # x-release-please-version
   uds zarf package verify "oci://ghcr.io/jonathanagustin/uds-takserver/takserver:${VERSION}-upstream" \
     --architecture amd64 \
     --certificate-identity-regexp '^https://github\.com/jonathanagustin/(uds-k3d-takserver|uds-takserver)/\.github/workflows/release\.yaml@refs/(tags/v[0-9]+\.[0-9]+\.[0-9]+|heads/main)$' \
     --certificate-oidc-issuer https://token.actions.githubusercontent.com
   ```

2. Verify the build provenance:

   ```bash title="Verify the build provenance"
   VERSION=1.10.0 # x-release-please-version
   gh attestation verify "oci://ghcr.io/jonathanagustin/uds-takserver/takserver:${VERSION}-upstream" \
     --owner jonathanagustin \
     --signer-workflow jonathanagustin/uds-takserver/.github/workflows/release.yaml
   ```

   Each release also attaches the same provenance as a Sigstore bundle
   (`takserver-<version>-upstream.provenance.sigstore.json`, pass
   `--bundle <file>`) and as an in-toto JSONL statement
   (`takserver-<version>-upstream.intoto.jsonl`). To read the verification bundle
   directly from GHCR, add `--bundle-from-oci`.

3. Add the same signature check to the package entry in your UDS bundle, so every
   deploy from the bundle verifies it. `core-base` does this in
   [`bundle/uds-bundle.yaml`](../../bundle/uds-bundle.yaml). Set `ref` to the
   version you verified followed by `-upstream`:

   ```yaml title="uds-bundle.yaml"
     - name: takserver
       repository: ghcr.io/jonathanagustin/uds-takserver/takserver
       ref: <version>-upstream
       keylessVerification:
         certificateIdentityRegexp: "^https://github\\.com/jonathanagustin/(uds-k3d-takserver|uds-takserver)/\\.github/workflows/release\\.yaml@refs/(tags/v[0-9]+\\.[0-9]+\\.[0-9]+|heads/main)$"
         certificateOIDCIssuer: https://token.actions.githubusercontent.com
   ```

4. Optionally verify a container image. The TAK, CloudTAK, and PostGIS images
   carry signed SLSA v1 build provenance as well. Verify an image tag listed in
   `zarf.yaml`:

   ```bash title="Verify an image"
   gh attestation verify "oci://ghcr.io/jonathanagustin/uds-takserver/<image>:<tag>" --owner jonathanagustin
   ```

5. Optionally verify a demo video. Videos on the `demo` release include Cosign
   bundles (`<video>.sigstore.json`) and SLSA v1 provenance
   (`demo-videos.intoto.jsonl`):

   ```bash title="Verify a demo video"
   cosign verify-blob demo-deploy.mp4 --bundle demo-deploy.mp4.sigstore.json \
     --certificate-identity https://github.com/jonathanagustin/uds-k3d-takserver/.github/workflows/demo.yaml@refs/heads/main \
     --certificate-oidc-issuer https://token.actions.githubusercontent.com
   ```

## Verification

Both the signature check and the provenance check must succeed before you
deploy. A successful `uds zarf package verify` accepts the package against the
release workflow's signing identity, and a successful `gh attestation verify`
accepts its build provenance. If a check fails, confirm that the package
version, architecture, and signing identity match the release.

![uds zarf package verify accepts the release package against the release workflow's signing identity](../../docs-site/public/demo/screens/release-signature-verified.webp)

![gh attestation verify accepts the build provenance for the same release package](../../docs-site/public/demo/screens/release-provenance-verified.webp)

## Troubleshooting

### The signature check fails

**Problem:** `uds zarf package verify` rejects the package.

**Symptom:** The command exits with an error about the signature or identity.

**Solution:** Check that `VERSION` is a published release and that
`--architecture` matches the artifact. Make sure the identity regular expression
is unchanged. Do not deploy a package that fails this check.

### The provenance check cannot find an attestation

**Problem:** `gh attestation verify` finds no attestation.

**Symptom:** The command reports that no attestations were found for the subject.

**Solution:** Confirm you are verifying a published release version with the
`-upstream` suffix and the `--owner jonathanagustin` option.

## Related documentation

- [Deploy a signed release](deploy-a-release.md)
- [CI workflows](../ci.md) describes the release workflow that signs the package.
- [Security policy](../../SECURITY.md)
