<!-- Copyright 2026 uds-takserver authors -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Federation Hub image

Builds the TAK Server Federation Hub from the `upstream/takserver` submodule
(issue #998). The `fedhub-image` workflow publishes it from `main` as
`ghcr.io/jonathanagustin/uds-takserver/takserver-federation-hub`, for amd64 and
arm64. [`fedhub/zarf.yaml`](../../../fedhub/zarf.yaml) packages it with the chart.

## Build and test

```bash
sha="$(git -C upstream/takserver rev-parse HEAD)"
tree="$(git -C upstream/takserver rev-parse 'HEAD^{tree}')"
UPSTREAM_SHA="$sha" UPSTREAM_TREE="$tree" REPO=fedhub-local \
  docker buildx bake -f .github/container-and-chart/fedhub/docker-bake.hcl --load
```

```bash
.github/container-and-chart/fedhub/smoke.sh fedhub-local/takserver-federation-hub:5.7-RELEASE-14
```

Both base images are on `dhi.io`, which needs `docker login dhi.io`. The
`fedhub-image` workflow runs the same two commands on pull requests that touch
this directory.

## What the image contains

| Path | Content |
| --- | --- |
| `/opt/tak/federation-hub/jars` | The five jars upstream's `constructFedhubDockerZip` task produces, unchanged |
| `/opt/tak/federation-hub/configs` | Upstream's default `federation-hub-broker.yml`, `federation-hub-ui.yml` and logback files |
| `/opt/tak/federation-hub/supervise.sh` | The entry point, added by this project |
| `/licenses/takserver` | Upstream `LICENSE.md`, `LICENSE.txt`, `THIRDPARTY.md`, `INTENT.md` |
| `/licenses/NOTICE.md` | Source, license and modification notice for this image |

## Runtime contract

| Item | Value |
| --- | --- |
| User | uid and gid 1000 |
| Ports | 9100 admin UI and API (client certificate required), 9101 federation v1, 9102 federation v2 |
| Certificates | Mount `takserver.jks`, `fed-truststore.jks`, `truststore-root.jks` and `ca.pem` at `/opt/tak/federation-hub/certs/files` |
| Administrator | Set `FEDHUB_ADMIN_CERT` to a PEM certificate path. It is added to `authorized_users.yml` on every start |
| State to persist | Mount one volume at `/opt/tak/federation-hub/data`. `authorized_users.yml`, `ui_generated_policy.json` and `policies/` are links into it |
| Heap sizes | `POLICY_MAX_HEAP` 192, `BROKER_MAX_HEAP` 384, `UI_MAX_HEAP` 256, `PLUGIN_MANAGER_MAX_HEAP` 192 (MiB) |
| Database | None. MongoDB is needed only when mission federation disruption is enabled |

The default configuration files carry upstream's well-known keystore password.
A deployment must replace them and supply its own keystores.

`supervise.sh` starts the policy manager, waits for its Ignite listener on
48500, then starts the broker, UI and plugin manager. If any of the four exits,
it stops the others and the container exits.

## License review of what ships

The five jars bundle 270 distinct third-party jars and six of TAK's own
modules. A first pass over the license metadata embedded in the third-party
jars, on the `5.7-RELEASE-14` build:

| License | Jars |
| --- | --- |
| Apache-2.0 | 174 |
| Eclipse Public License | 21 |
| BSD | 14 |
| CDDL or GPL with the Classpath exception | 7 |
| MIT | 3 |
| LGPL (`javassist`) | 1 |
| Public domain or CC0 | 1 |
| Other named licenses (ANTLR, H2, MSV `xsdlib`, ICU, JCache specification, OkHttp) | 6 |
| No license metadata inside the jar | 43 |

- No MrSID, Oracle or other proprietary library was found.
- Every bundled library is accounted for in the image itself. The build
  generates `/licenses/takserver/third-party/THIRD-PARTY.md` from the archives
  and copies out each library's own license and notice files. A library that
  declares no license and is not in `third-party-licenses.tsv` stops the build.
- `third-party-licenses.tsv` holds the licenses of the libraries that state
  none inside their own jar, each with the source it was confirmed against.
  Review it again when a version in the image changes.
- The image does not include MongoDB. Upstream's optional `hub-db` image is
  `mongo:6.0`, which is under the Server Side Public License.
- The export-control and naming questions recorded in `docs/licensing.md` for
  TAK Server apply to the hub as well, in the same way as for the TAK Server
  images this project already publishes.

## Not done yet

- A UDS package: chart, `Package` resource with passthrough ingress for 9102,
  network policies, read-only root filesystem and persistent volumes.
- Keycloak sign-in for the hub UI.
