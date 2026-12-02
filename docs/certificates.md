<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Certificates

This page explains how the TAK Server on UDS package creates, stores, and renews
the certificate authority (CA) and the certificates TAK Server and its clients
use, and why it works that way. Read it to understand where each key lives, what
an upgrade keeps, and what you can supply yourself. It describes the design and
does not teach a procedure. To enroll a client, see
[Single sign-on](sso.md) and [Connect an ATAK test device](how-to/connect-atak-test-device.md).
For the Secret and ConfigMap names, see [Configuration](configuration.md#what-the-chart-mounts).

## How certificates are generated

```mermaid
%%{init: {"htmlLabels": false}}%%
flowchart TB
  job["Pre-install Job takserver-cert-init"] --> ca["Root CA"]
  ca --> certs["Server, admin, and user certificates"]
  ca --> cakey["Secret takserver-ca-key: the CA private key"]
  certs --> cm["ConfigMap cert-migration: certificates and truststores"]
  certs --> secret["Secret takserver-certs: certificates, private keys, and keystores"]
  secret --> pods["TAK pods mount the Secret"]
  pwd["Secret takserver-keystore: random keystore password"] -- "rendered into CoreConfig at pod start" --> pods
```

No private key, keystore, certificate signing request (CSR), or certificate revocation list (CRL) is stored in this repository. `charts/takserver/values.yaml` `certs` sets the CA subject (`uds-tak-ca`, `VA`, `Arlington`, `TAK`, `UDS`). The pre-install Job `takserver-cert-init` runs `/opt/tak/certs/publish-cert-configmap.sh` in the `takserver-config` image. That script runs the same steps as TAK's `generateClusterCerts.sh` from tag `5.7-RELEASE-14` (`makeRootCa.sh` and `makeCert.sh` for the server, admin, and user). It POSTs ConfigMap `cert-migration` with the certificates and truststores, and Secret `takserver-certs` with those files plus the private keys and keystores. The upstream chart can only mount the ConfigMap. The `takserver-oidc` module swaps that volume for the Secret when the pod is created, so a TAK pod never mounts the ConfigMap.

TAK Server's security page shows what it loaded from those files: the keystore and truststore paths, the TLS version, and that certificate enrollment is on.

![TAK Server's security configuration page, with the keystore, the truststore and certificate enrollment](../docs-site/public/demo/screens/tak-security.webp)

## Keystore passwords

A fresh install stores a random keystore password in Secret `takserver-keystore` and renders it into CoreConfig at pod start. The password is not in the ConfigMap, the image, or git. An upgrade that already has ConfigMap `cert-migration` and no Secret keeps `atakatak`, because that is the password those certificates were generated with. `ca-do-not-share.key` is stored in Secret `takserver-ca-key` and is not copied into `takserver-certs`. The same Job removes private keys and keystores from the ConfigMap, including on an upgrade that still has them there. CloudTAK copies `admin.key` from `takserver-certs`.

## Revocation

CoreConfig names a CRL, `certs/crl/ca.crl`, in `<security><tls>`. The `takserver-oidc` module writes it to Secret `takserver-crl`, signed by the TAK CA, and mounts that Secret into every TAK pod. A TAK pod waits for the Secret before it starts, and TAK reads the file only at startup. New TakClient certificates use TAK's certificate-table revocation with `x509checkRevocation="true"`; the CRL is a backstop. Legacy locally signed certificates retain the CRL reload fallback during their one-time migration. A periodic refresh before the cached CRL expires also requests a maintenance reload.

## Security properties

OpenSSF Best Practices: `crypto_weaknesses` is answered by the random per-deploy password in Secret `takserver-keystore`, with the legacy password kept only so an existing install can still open its certificates. `no_leaked_credentials` is answered by keeping that password, the CA private key, and the other private keys and keystores in Secrets. ConfigMap `cert-migration` keeps certificates and truststores. The bestpractices.dev form itself is not in this repository.

## PKCS#12 and keystore formats

`certs.pkcs12` sets the format of the `.p12` files. `modern`, the default, passes TAK's `--fips` flag, so every `.p12` uses PBES2 (PBKDF2, AES-256-CBC) with an HMAC-SHA256 MAC, and the Job fails if one doesn't. `legacy` is TAK's own OpenSSL 3 output (`-legacy`: RC2 or 3DES with a SHA-1 MAC).

The `.jks` keystores TAK Server loads are written by the Java Development Kit (JDK) 17 `keytool` as PKCS#12 with AES-256-CBC and HMAC-SHA256 in both modes, including `takserver-web.jks` from `issue-web-cert.sh`. TAK opens them with `keystore="JKS"` through the JDK's keystore compatibility mode. In `modern` mode `makeRootCa.sh` also writes `truststore-root-legacy.p12`, which holds only the public CA certificate. The Job records the format in the ConfigMap annotation `uds.dev/pkcs12-format`, and `uds run test:pkcs12` checks every keystore when it says `modern`. The setting only applies when the Job generates the CA, so an upgrade keeps the existing files.

## Web certificate renewal

On each install or upgrade, the web certificate hook checks the existing web keystore in Secret `takserver-certs` or its legacy ConfigMap location. It keeps a readable private-key entry only when its certificate chains to the current CA, covers the configured web Service in its subject alternative names, and has at least 30 days left. Otherwise it issues a replacement. After publishing the Secret, the certificate Job applies the API Deployment's `uds.dev/web-keystore-sha256` pod annotation, so changed keystore content makes TAK load it on restart. The first upgrade to this behavior also adds that annotation and restarts an existing API once. Reapplying an unchanged annotation does not restart it again, and a failed reload is retried without issuing another certificate. The Job's additional Deployment access is limited to `patch` on `takserver-api`.

## Android clients

Android can't import a PKCS#12 file that uses AES on at least versions 9 through 13. For an Android ATAK device, export its certificate from PEM in the old format, for example `openssl pkcs12 -export -legacy -in device.pem -inkey device.key -certfile ca.pem -out device.p12`. Do that instead of setting `legacy` for the whole deployment.

## Supplying your own certificates

If ConfigMap `cert-migration` already exists, the Job leaves it alone. That is how an operator supplies certificates. Zarf `sensitive: true` variables are a poor fit for a directory of keystores, so this package does not take the key material as package variables.

`uds run test-install` does not create the ConfigMap first, so CI generates the certificates at deploy time. The smoke and Playwright tasks read `admin.pem` and `admin.key` from Secret `takserver-certs`.

## Repository history

Older commits of this branch still contain the keystores that used to live in `chart/files/certs`. The working tree does not. A public copy of the repository needs a history that never had those files.

## Related documentation

- [Single sign-on](sso.md) explains certificate enrollment on 8446.
- [Configuration](configuration.md) lists the Secrets and ConfigMaps the chart mounts.
- [Upgrade from 0.6 to 0.7](how-to/upgrade-from-0-6.md) covers what changes for an existing install's certificates.
- [Generate certificates at deploy time](../adr/0002-generate-certificates-at-deploy-time.md) records why the CA is made at install.
