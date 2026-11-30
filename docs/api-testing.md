# API test suite

The repository tests the TAK Server application programming interface (API) with a Playwright suite under [`tests/crud/`](../tests/crud/). It runs against a real server, never a mock, in two places: the package deployed on a UDS cluster, and a single TAK Server built from the public source.

## What it checks

| Layer | What it does | Size on 5.7-RELEASE-14 |
| --- | --- | --- |
| Surface | Calls every operation the server publishes in its OpenAPI document, with credentials and without, and checks the response against the published schema | 393 operations |
| Journeys | Takes real objects through create, read, update and delete, and checks each step by reading the result back | all 393 operations are called by at least one journey |
| Federation Hub | The hub's own API: access rules, and a federation policy from registration to removal | separate project in the same suite |

The journeys cover missions and their content, layers, subscriptions, roles and invitations, files, device profiles, checklists and templates, data feeds, inputs, users and groups, certificates and enrollment, federation settings, and the runtime switches.

A journey that changes a server-wide setting reads the current value first and puts it back.

## Run it

### Against a deployed package

```sh
uds run test:api-crud --set RUN_TAK_API_MUTATION_E2E=1
```

The task refuses to run without `RUN_TAK_API_MUTATION_E2E=1`, because the journeys write to the server. It signs in with the admin certificate. The UDS install job in continuous integration (CI) runs it on the disposable test cluster.

### Against a standalone server

```sh
tests/crud/standalone/server.sh build   # compile TAK Server from upstream/takserver
tests/crud/standalone/server.sh up      # start the database and the server
tests/crud/standalone/server.sh test    # run the suite with both logins
tests/crud/standalone/server.sh down
```

- `build` applies the same source patches as the image build, so the server under test is the one the package ships.
- `test` runs the suite twice: once with the password login on port 8446 and once with the admin certificate on port 8443.
- The standalone server is disposable. It has a signing certificate authority (CA) and sets two flags the deployed run does not, which turn on the enrollment journey and the configuration-write journeys.

## What differs between the two

| | Deployed package | Standalone server |
| --- | --- | --- |
| Login | Admin certificate | Password and admin certificate |
| Shape | Clustered, behind the gateway | One node, one connector |
| Certificate enrollment journey | Skipped | Runs |
| Security, federation and messaging configuration writes | Skipped | Run, writing back what was read |
| Journeys that sign in as a throwaway user | Skipped | Run |

### What cluster mode changes

The deployed package runs TAK Server in cluster mode. A standalone server does not. The suite tells them apart by the server id and expects what each does. These were found on the CI cluster and traced in the 5.7-RELEASE-14 source:

| Operation | Standalone | Cluster mode |
| --- | --- | --- |
| Subscribe a client that is not connected to a mission, by name | 201 | 500 after about 18 seconds, with the subscription stored |
| The same, by guid | 201 | 201 after about 18 seconds |
| Unsubscribe such a client | Removes it | Answers 200 and removes nothing |
| List a new or changed static subscription | At once | Up to 60 seconds later |
| Update a streaming data feed | 200 | 500: the feed is never saved to CoreConfig when it is created |
| Copy a mission | The copy has the content | The copy had no content after 20 seconds. The cause is not established |

### Requests without credentials

The suite sends every operation with no credentials and requires a refusal: 401, 403, or a redirect to the login page. The deployed package's browser route answers 405 to an anonymous POST, PUT or DELETE. The suite counts that as a refusal only after the same route answers 405 to the same method on a path that does not exist, which shows the request was turned away before it was routed.

## Coverage is measured

The number of operations the journeys call is measured from the requests a run makes, not estimated from the source:

```sh
cd tests
TAK_RECORD_REQUESTS=/tmp/requests.txt pnpm exec playwright test \
  --config playwright.crud.config.ts --project=api --grep-invert "@surface"
python3 crud/scripts/report-api-coverage.py crud/openapi/5.7-release-14.json /tmp/requests.txt
```

The report lists by path any operation no journey called. `--min PERCENT` makes it fail below a floor.

## When the TAK Server version changes

The recorded OpenAPI document is selected by version. `tests/crud/tests/api/version.spec.ts` compares it with what the live server publishes and fails on any difference, in both directions.

1. Re-record the document: `tests/crud/scripts/record-openapi.sh <version>`.
2. Run the suite. A journey that fails names a behavior that changed.

## Server behavior the suite pins

Some upstream behavior is surprising. The suite asserts it as it is, with a comment at the assertion, so a version that changes it shows up as a failure and not as a quiet pass.

| Behavior | Detail |
| --- | --- |
| Three mission routes were declared twice | Adding a data feed to a mission, deleting a mission map layer, and moving a mission layer answered 500 to every request on upstream 5.7-RELEASE-14. The image build patches them. See [Building images](building.md) |
| Mission map layer needs `creatorUid` twice | The route takes it in the query and does not copy it onto the layer; a body without it is a 500 |
| Streaming data feed needs `anongroup` | Leaving it out is a 500. A name with anything but letters and digits is a 400 |
| Sending a mission by guid | 500 for a contact that is not connected, where the same send by name is 200 |
| Cached mission document | Not refreshed by an external-data change; the change log is the reliable readback |
| Unsubscribing from a mission | Keeps the stored subscription unless `disconnectOnly=false` is passed |
