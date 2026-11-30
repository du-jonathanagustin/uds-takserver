# Connect VR-TAK to TAK Server

VR-TAK is the TAK Product Center's virtual reality client. It is a Windows program built on Unreal Engine, and it also runs without a headset in its Desktop mode. This guide gives a VR-TAK user a connection to a `takserver` deployment, and says exactly what has been tested and what has not.

VR-TAK is an external client. Nothing in the `takserver` package or bundle installs it.

## What you'll accomplish

You create a dedicated identity with a `TakClient` resource, import the data package it issues into VR-TAK, and connect to the streaming endpoint. A marker another client shares in the same group appears in VR-TAK.

## What has been tested

VR-TAK itself has not been run against this package. No Windows machine with the program was available.

What was tested is the part of VR-TAK that talks to the server. VR-TAK connects through `commoncommo`, the same network library ATAK uses, and that library builds on Linux from the ATAK source in this repository. The test drives it with the calls VR-TAK makes, and repeats VR-TAK's data package import step by step from its source.

| Check | Result |
| --- | --- |
| VR-TAK's import reads the `TakClient` data package as issued | One connection: the streaming host, port 8089, `ssl`, the client certificate and the truststore |
| The library connects on 8089 with that certificate and truststore | Connected |
| A marker a second client sends reaches the VR-TAK identity | Received |
| A wrong certificate password | Refused before connecting |
| A truststore without the server's certificate authority (CA) | Refused: the server certificate does not verify |
| A client certificate from another CA | The server drops the connection |
| The three files VR-TAK derives with `openssl` authenticate an HTTPS call on 8443 | 200 |

The first six run against a standalone TAK Server in CI ([`tests/vrtak/run.sh`](../../tests/vrtak/run.sh)). The connection and the marker also run against the deployed package, through the passthrough gateway, with packages the operator issued ([`tests/vrtak/cluster.sh`](../../tests/vrtak/cluster.sh)).

Not tested: the VR-TAK user interface, map rendering, the Import Manager's own file handling, video, and anything in VR.

## Versions

| Item | Value |
| --- | --- |
| VR-TAK source | [TAK-Product-Center/VR](https://github.com/TAK-Product-Center/VR) at `4bd38497`, tags `5.4-RELEASE-7` and `5.5-RELEASE-0` |
| Build prerequisites, from its README | Unreal Engine 5.3.2 source with the repository's `EnginePatch` copied over it, and Visual Studio 2022 |
| Network library in VR-TAK | `commoncommo` 1.17.1, shipped as a Windows library |
| Network library tested | `commoncommo` 1.17.2 from `upstream/atak-civ`. The public headers differ from 1.17.1 in the patch number and two parameter names |
| Bundled `openssl.exe` | OpenSSL 0.9.8h. The test used OpenSSL 3.0 for the same commands |
| Certificate formats | PKCS#12 for the client certificate and for the truststore, each with a password |

## Prerequisites

- A running `takserver` deployment and permission to create `TakClient` resources. See [ATAK test device](../atak-device.md#provisioning-device-certificates).
- VR-TAK on a Windows machine that can reach the passthrough gateway on port 8089.
- The streaming name, `takserver-stream.<domain>`, must resolve on that machine to the passthrough gateway.

## Steps

1. Create an identity for the VR-TAK user, in the group whose markers they should see:

   ```bash title="Create the VR-TAK identity"
   uds zarf tools kubectl apply -f - <<'YAML'
   apiVersion: tak.uds.dev/v1alpha1
   kind: TakClient
   metadata:
     name: vrtak-user
     namespace: takclients
   spec:
     callsign: vrtak-user
     groups:
       - Operators
   YAML
   uds zarf tools kubectl wait takclient/vrtak-user -n takclients \
     --for=condition=Ready --timeout=180s
   ```

2. Save the data package to a private directory. It holds a private key:

   ```bash title="Export the data package"
   umask 077
   uds zarf tools kubectl get secret vrtak-user -n takclients \
     -o 'jsonpath={.data.package\.zip}' | base64 -d > vrtak-user.zip
   ```

3. Move `vrtak-user.zip` to the Windows machine over a channel you trust.

4. In VR-TAK, open the Import Manager from the ribbon and import `vrtak-user.zip`. VR-TAK's manual describes this in section 4.8.4.2.

5. Open Settings, then Connections. The connection is named `TAK Server`. Select it to connect. Press Refresh if it is not listed.

## Create a connection manually

If the import does not create the connection, use Create Connection in the same tab with the same material. Unzip the package and enter:

| Field | Value |
| --- | --- |
| Host | `takserver-stream.<domain>` |
| Port | `8089` |
| Protocol | SSL |
| Client certificate | `certs/vrtak-user.p12` |
| Certificate authority | `certs/truststore.p12` |
| Both passwords | The `clientPassword0` value in `certs/server.pref` |

A failure of the import with a success of the manual entry would point at the package layout, not at the server.

## Verification

A green dot beside the connection means the stream is up. Then share a marker from another client in the same group, such as CloudTAK or ATAK, and confirm it appears in VR-TAK.

## Data packages, Data Sync and attachments

VR-TAK sends these over HTTPS to port 8443 on the host it streams to. The package does not publish that port by default. Turn it on with one value and one gateway port:

```yaml title="Publish the API on the streaming host"
# The takserver package's uds-takserver-config chart
standardPorts:
  desktopApiEnabled: true
```

The passthrough gateway Service must also list 8443. In a bundle, append this to the `service.ports` override of the Core `istio-passthrough-gateway` chart and keep its other entries:

```yaml
- name: tls-tak-desktop-api
  port: 8443
  protocol: TCP
  targetPort: 8443
```

- **What it opens:** `takserver-stream.<domain>:8443`, as TLS passthrough to the same API connector the `takserver-api` host reaches on 443. TAK Server still requires the client certificate.
- **What CI checks:** with the three files VR-TAK derives from the data package, `GET /Marti/api/version` on that port answers 200, and a client with no certificate is refused. This is the same test as the stream, [`tests/vrtak/cluster.sh`](../../tests/vrtak/cluster.sh).
- **What is not checked:** a data package upload or a Data Sync session from VR-TAK itself.

Without that value, markers and chat still work. They use the stream.

## The server name

`commoncommo` verifies the server certificate against the truststore and does not compare the name in it with the host it connected to. The test connected by IP address to a server whose certificate does not list that address. So the certificate name gap in issue #940 does not stop VR-TAK or ATAK from streaming.

## Troubleshooting

### The connection stays red

**Problem:** VR-TAK cannot open the stream.

**Solution:** From the Windows machine, check that `takserver-stream.<domain>` resolves and that port 8089 is reachable. Then check the identity is still `Ready`. Deleting a `TakClient` revokes its certificate at once.

### HTTPS features fail although the stream is green

**Problem:** A data package upload or Data Sync fails.

**Solution:** Port 8443 on the streaming host is off by default. See [Data packages, Data Sync and attachments](#data-packages-data-sync-and-attachments).

### An older data package fails HTTPS even where 8443 is reachable

**Problem:** A package issued before this fix gives VR-TAK an empty CA file.

**Symptom:** `caCert.pem` in the connection's folder is empty.

**Solution:** Issue a new package. Older truststores marked the CA certificate in a way that made `openssl pkcs12 -cacerts` skip it, and VR-TAK builds its CA file with that command.

## Building and distributing VR-TAK

This repository does not build or publish VR-TAK. Before anyone publishes a build of it, the terms below need a review by counsel. These are observations from the upstream repository, not legal conclusions:

- The repository's `LICENSE` is the GNU General Public License version 3.
- Building it needs Unreal Engine source, which Epic Games licenses under its own end user license agreement.
- The repository's `EnginePatch` directory holds modified Unreal Engine files.
- It ships third-party Windows binaries, among them a video library with a license file of its own (`Gv2F`), and map and icon data under `Data`.

The test program here links only `commoncommo` from the ATAK source and is not distributed.

## Related documentation

- [ATAK test device](../atak-device.md): how `TakClient` issues certificates and data packages
- [Prepare a TAKX desktop connection](connect-takx-desktop.md): the other desktop client, with the same HTTPS limit
- [Networking](../networking.md): the gateway hosts and ports
- [API test suite](../api-testing.md)
