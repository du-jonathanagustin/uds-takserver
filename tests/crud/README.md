# TAK Server API suite

Playwright tests for the TAK Server REST API, with no mocks.

**Run this only against a disposable deployment.** The suite creates and deletes
records and edits server-wide settings on the server it is pointed at. It
refuses to run unless `RUN_TAK_API_MUTATION_E2E=1` is set, and it is not part
of `uds run test:all`.

## What it changes, and what an interrupted run leaves behind

Each journey cleans up after itself when it finishes. A run that is interrupted
(Ctrl-C, a killed job, a lost connection) skips that cleanup:

| What the suite touches | Cleanup on a normal run | Left behind if interrupted |
| --- | --- | --- |
| Records it creates: missions, data feeds, users, groups, map layers, device profiles, video feeds, icon sets, certificates, plugin data | Deleted at the end of each journey. Names start with `e2e-` | The `e2e-` records |
| Inputs | The input it adds is removed | An extra listening input and its port |
| Federation settings: outgoing connections, federate and CA group mappings, hop limits, tokens | Removed or set back | Outgoing connections to `*.example.com`, and changed mappings or limits |
| Quality of service and VBM settings | Restored from the values read at the start | Delivery rate limiting or VBM left changed |
| Retention policy, schedule and mission-archive config | Restored from the values read at the start | Changed retention settings, if the retention service is running |

There is no separate cleanup command. After an interrupted run, replace the
deployment.

| Part | What it covers |
| --- | --- |
| `tests/api/surface.spec.ts` | One test per operation in the server's OpenAPI document: every protected operation rejects a request with no credentials, and every read answers an admin |
| `tests/api/version.spec.ts` | The live server is the recorded release, and its published operations match the recorded surface |
| `tests/api/*.crud.spec.ts` | Create, read, update and delete journeys for missions, data feeds, subscriptions, federation, users, groups, inputs, map layers, device profiles, video, retention, certificates and more |
| `tests/api/contract*.spec.ts` | Responses match the schemas the server publishes |
| `tests/fedhub/` | Federation Hub admin API: read surface, authorization, and opt-in mutations |

## The recorded surface

`openapi/5.7-release-14.json` is the OpenAPI document a server built from
`upstream/takserver` serves at `/v3/api-docs`: 302 paths, 391 operations and 254
schemas. Record it again whenever the submodule moves:

```bash
tests/crud/scripts/record-openapi.sh 5.7-RELEASE-14
```

Record only from a server built from this repository's submodule.

## Running

On a disposable deployment of the package, with the admin client certificate:

```bash
RUN_TAK_API_MUTATION_E2E=1 uds run test:api-crud
```

The Test workflow runs this on the cluster its `validate-install (amd64)` job
creates and discards.

Against a standalone server, from `tests/`:

```bash
# Admin client certificate on the 8443 connector. The two optional URLs add
# the tests that send no credentials: TAK_SSO_URL is the application route
# through the tenant gateway, and TAK_HTTPS_URL is the enrollment-only 8446
# connector, which has its own contract tests.
RUN_TAK_API_MUTATION_E2E=1 \
TAK_CERT_URL=https://takserver-api.uds.dev \
TAK_SSO_URL=https://takserver.uds.dev \
TAK_HTTPS_URL=https://takserver.uds.dev:8446 \
TAK_CLIENT_CERT=admin.pem TAK_CLIENT_KEY=admin.key \
pnpm test:crud

# File-auth admin password on the 8446 connector.
RUN_TAK_API_MUTATION_E2E=1 \
TAK_BASE_URL=https://localhost:8446 TAK_ADMIN_PASSWORD='...' pnpm test:crud
```

Tests of the password grant, password policy and file users skip in certificate
mode. The enrollment endpoints under `/Marti/api/tls` skip there too: the server
serves them on 8446 only.

Federation Hub, with the certificate named in the hub's `authorized_users.yml`
and the CA that signed the hub's server certificate. The authorization tests
verify the hub against that CA, so the host name in `FEDHUB_BASE_URL` must be
one the hub certificate names:

```bash
FEDHUB_BASE_URL=https://localhost:9100 \
FEDHUB_CA_CERT=ca.pem \
FEDHUB_CLIENT_CERT=admin.pem FEDHUB_CLIENT_KEY=admin.key \
pnpm exec playwright test --config playwright.crud.config.ts --project=fedhub
```

The hub tests only read unless `RUN_FEDHUB_MUTATION_E2E=1` is set, which adds
the tests that change the hub's policy. Use a disposable hub for those.

## Results on the public source

On a standalone server and hub built from `upstream/takserver` at
`5.7-RELEASE-14`: 806 passed and 4 skipped with a password, 771 passed and 39
skipped with the admin certificate, and 15 passed against the Federation Hub.
The suite has not yet been run against the deployed UDS package.

## Requests with no credentials

Every protected operation must refuse a request that carries no credentials:
401 or 403, or a redirect to login behind an identity provider. Where that is
tested depends on the deployment:

| Deployment | Application API without credentials | Also tested |
| --- | --- | --- |
| Standalone server | The 8446 connector the suite signs in on | |
| Deployed package | `TAK_SSO_URL`, the browser route through the tenant gateway | The 8443 connector refuses a client with no certificate in the TLS handshake. The 8446 connector is limited to enrollment and may answer 405 for a method it does not serve |

A 405 from the enrollment connector is that connector's contract. It is not
counted as the API refusing an unauthenticated caller.

On the deployed package the browser route redirects an anonymous GET to the
login page and answers 405 to an anonymous POST, PUT or DELETE. The suite
counts that 405 as a refusal only after the route answers 405 to the same
method on a path no controller maps, which shows the refusal happens before
the request is routed. On any route where that control is not 405, a 405 fails
the test.

The run prints what each route answered and whether the gateway or TAK Server
answered, and attaches the full list as `anonymous-responses.json`.

## Cluster mode

The deployed package runs TAK Server in cluster mode and a standalone server
does not. The suite tells them apart by the server id and expects what each
does. The differences, read from the 5.7-RELEASE-14 source, are listed in
`src/deployment.ts`:

- Subscribing a client that is not connected to a mission by name answers 500
  after about 18 seconds, with the subscription stored. The route by guid
  answers 201 after the same wait.
- Unsubscribing such a client answers 200 and removes nothing.
- A new or changed static subscription can take up to 60 seconds to show in
  the list.
- Updating a streaming data feed answers 500.

## Which operations the journeys call

The surface tests touch every published operation once. The journeys go further, and how far is measured, not estimated: set `TAK_RECORD_REQUESTS` to a file, run the suite without the surface tests, and report against the recorded API.

```bash
TAK_RECORD_REQUESTS=/tmp/requests.txt pnpm exec playwright test \
  --config playwright.crud.config.ts --project=api --grep-invert "@surface"
python3 crud/scripts/report-api-coverage.py crud/openapi/5.7-release-14.json /tmp/requests.txt
```

On the standalone server the journeys call all 393 operations. The report lists by path anything that is not called. `--min PERCENT` makes it fail below a floor.

A deployed package runs fewer of them: enrollment, the configuration writes and the journeys that sign in as a throwaway user need the settings below.

## What depends on the server under test

| Setting | Set by | Effect |
| --- | --- | --- |
| `mission-route-paths.patch` in `.github/container-and-chart/docker/` | the checkout | The three mission routes upstream declares twice are expected to work. Without the patch they are expected to answer 500. `TAK_MISSION_ROUTES_PATCHED=0` or `1` overrides it for a server built from another tree. Pass `--renames crud/openapi/patches/mission-route-paths.json` to the coverage report for a patched server. |
| `TAK_SIGNING_CA=1` | the standalone rig | The certificate enrollment journey runs. |
| `TAK_API_ALLOW_CONFIG_WRITES=1` | the standalone rig | The security, federation and messaging configuration are written back unchanged, and an empty directory configuration is written. Never set this for a deployment you want to keep. |
| a password login | the deployment | The active-groups journey signs in as a throwaway user, so it never changes the groups of the identity the suite runs as. |
