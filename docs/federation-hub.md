# Federation Hub

The Federation Hub is the part of TAK Server that joins separate TAK Servers together. Each server connects to the hub as a federate, and the hub decides which federates may send to which. This repository builds the hub from the public TAK Server source, publishes the image, and has a chart for it. It is separate from the `takserver` package and nothing installs it by default.

## What is here

| Piece | Where | State |
| --- | --- | --- |
| Image | [`.github/container-and-chart/fedhub/`](../.github/container-and-chart/fedhub/) | Built for amd64 and arm64 and published as `ghcr.io/jonathanagustin/uds-takserver/takserver-federation-hub` |
| Chart | [`charts/federation-hub/`](../charts/federation-hub/) | Available from source. Deploys the hub with an optional UDS `Package` |
| Zarf package | [`fedhub/zarf.yaml`](../fedhub/zarf.yaml) | Carries the chart and the image. It is a separate package and is not in the `takserver` bundle |

## How the hub works

- **Four processes in one container.** The policy manager starts first and owns the shared cache. The broker, the admin interface and the plugin manager start once it is listening. If any one exits, the container stops.
- **Federates are identified by their certificate authority (CA).** A federate connects with a client certificate. The hub reads the certificate chain and puts the federate in the group of the CA that issued it, so the client must present its certificate and the CA certificate.
- **A policy is a graph.** Each node is a CA group and each edge allows traffic one way. With an edge from A to B, A's traffic reaches B and B's does not reach A.
- **Ports.** 9102 is federation protocol version 2. 9101 is version 1, which upstream has deprecated and the chart leaves off. 9100 is the admin interface, which also requires a client certificate.

## Deploy the package

Create the package from a checkout, deploy it to a cluster with UDS Core, then create the two Secrets the hub reads:

```bash title="Create and deploy the Federation Hub package"
uds zarf package create fedhub --confirm
uds zarf package deploy zarf-package-federation-hub-*.tar.zst --confirm
```

- **Deploy first, then create the Secrets**, in the `federation-hub` namespace. Zarf puts its image pull secret only in a namespace it creates, so a namespace made beforehand cannot pull the image. The pod waits for the Secrets and starts when they exist. They are described under [Deploy the chart](#deploy-the-chart).
- **`DOMAIN`** sets the gateway domain, as in the `takserver` package.
- **Any chart value** can be set under `chartOverrides.federation-hub` in a values file passed with `--values`.

[`fedhub/ci/deploy-test.sh`](../fedhub/ci/deploy-test.sh) deploys the package with throwaway certificates in that order and checks the hub's admin API. CI runs it on a k3d cluster after `zarf init`.

## Deploy the chart

Use `charts/federation-hub/` from the repository checkout. The [OCI Helm chart publisher](helm-charts.md) currently publishes the TAK configuration and CloudTAK charts only.

The chart reads two Secrets that you create first:

| Secret | Value | Holds |
| --- | --- | --- |
| `federation-hub-certs` | `certificates.secretName` | The hub's keystore and truststores, and `admin.pem`, the certificate of the first administrator |
| `federation-hub-keystore` | `keystorePassword.secretName` | The keystore password, under the key `password` |

```yaml title="federation-hub-values.yaml"
domain: uds.dev
federation:
  host: fedhub          # fedhub.<domain> on the passthrough gateway
  v2Enabled: true
admin:
  host: fedhub-admin
  expose: true
udsPackage:
  enabled: true
```

- **Transport Layer Security (TLS) ends at the hub.** Both ports go through the passthrough gateway, because the hub has to see the client certificate chain.
- **State is on a volume.** Policies, the administrator list and the active policy survive a restart.
- **Outbound federation.** List the hubs this one connects to under `remoteHubs`; the chart writes the egress rules for them.

`helm test` checks that the listeners the values ask for are the ones the running hub opened.

## Verified behavior

These were run, not assumed:

- Two real TAK Servers federated through the hub. With a policy edge from A to B, A's position reports reached B and B's did not reach A. Reversing the edge reversed the result.
- CI installs the chart in four configurations on a k3d cluster, and each time the running hub's listeners match the values. The image is published only after that passes.
- The API suite takes a policy through its life on a running hub: register two CAs, save a policy, activate it, reverse it, remove the CAs. See [API test suite](api-testing.md).

## Licensing

The hub is part of TAK Server and carries the same license. The image also bundles third-party libraries under their own licenses.

- `/licenses/takserver/` in the image holds upstream's license files.
- `/licenses/takserver/third-party/THIRD-PARTY.md` lists every bundled library and the license it declares. The image build generates it from the archives and stops if a library is unaccounted for.
- `/licenses/takserver/third-party/files/` holds the license and notice files those libraries carry.
- The image does not include MongoDB. Upstream's optional hub database image is under the Server Side Public License and is not used here.

See [Licensing and export](licensing.md) for the project as a whole.

## Not done

- A bundle entry for the hub, and a published copy of its Zarf package. The package is created from this repository.
- Single sign-on for the admin interface. It uses client certificates only.
- Federation protocol version 1 has not been tested.
