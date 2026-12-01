# TAK table

A VR view of what TAK Server knows, built from open parts. It runs in a
browser: on a desktop it is a 3D view, and in a headset that supports WebXR
it is a table about a meter across with every object standing on it.

This is a prototype. It shows positions and call signs. It does not send
anything to TAK Server, and it is not packaged for a cluster yet.

## Why this exists

The government VR client, VR-TAK, is a Windows program built on Unreal
Engine. It connects to this package (see
[Connect VR-TAK](../docs/how-to/connect-vr-tak.md)), but it cannot run in a
Linux cluster or in a test job, and it has to be built from source on Windows.

The interface it uses is open, though. TAK Server sends Cursor on Target
events over TLS to any client that holds a certificate from its CA. This
directory reads that same stream and draws it with WebXR, which every current
headset browser supports.

## Parts

| Part | What it does |
| --- | --- |
| `relay/` | Holds one connection to TAK Server's streaming port with a client certificate, keeps the latest position of each object, and serves the page and a feed of changes. Node, no dependencies. |
| `web/` | The page. three.js draws the table; WebXR puts it in the headset. |
| `test/` | A stand-in TAK streaming port and a headless browser with an emulated Meta Quest 3. |

A browser cannot open the streaming port itself: the port is raw TLS with a
client certificate, not HTTP. The relay is the only part that holds a
certificate, and it only listens. A request that is not a read gets `405`.

The relay listens on `127.0.0.1` by default. For headset testing, set
`LISTEN_HOST` to a reachable address only on an isolated test network or
behind an authenticated proxy. Anyone who can reach the relay can see the
positions available to its TAK client certificate.

## Run it against a deployment

Create a client and read its certificate:

```bash
kubectl apply -f - <<'EOF'
apiVersion: tak.uds.dev/v1alpha1
kind: TakClient
metadata:
  name: vr-table
  namespace: takclients
spec:
  callsign: VR-TABLE
  groups:
    - Operators
EOF
kubectl get secret -n takclients vr-table -o json \
  | jq -r '.data | to_entries[] | select(.key | test("^(client.pem|client.key|ca.pem)$")) | "\(.key) \(.value)"' \
  | while read -r name value; do echo "$value" | base64 -d > "$name"; done
```

Build the page and start the relay:

```bash
pnpm install
pnpm build
TAK_HOST=tak.uds.dev TAK_CLIENT_CERT=client.pem TAK_CLIENT_KEY=client.key TAK_CA=ca.pem pnpm start
```

Open `http://localhost:8080`. A headset needs HTTPS: WebXR is only offered to
pages loaded over HTTPS or from `localhost`.

| Setting | Default | Meaning |
| --- | --- | --- |
| `TAK_HOST` | required | Host of the streaming port |
| `TAK_PORT` | `8089` | Streaming port |
| `TAK_CLIENT_CERT`, `TAK_CLIENT_KEY`, `TAK_CA` | required | PEM files from the TakClient Secret |
| `TAK_SERVER_NAME` | unset | When set, the server certificate must carry this name. When unset, the certificate must chain to `TAK_CA` and the name is not compared, which is what TAK clients do. |
| `LISTEN_PORT` | `8080` | Port for the page and the feed |
| `DEFAULT_LIFETIME_SECONDS` | `300` | How long an object with no stale time stays |
| `MAX_MARKERS` | `5000` | Objects kept at once |

The page takes two optional query parameters: `origin=LAT,LON` fixes the
center of the table, and `scale=N` sets how many meters of ground one meter
of table shows. Without them the page centers on what it first receives.

## Test

```bash
pnpm test
```

The test starts a TLS server that requires a client certificate and sends
Cursor on Target events, starts the relay against it, and loads the page in a
headless browser with an emulated headset. It then enters a VR session and
checks where each object is in the room, that a moved object moves, that a
deleted or stale object leaves, and that a relay with a certificate from a
different CA receives nothing.

The emulated headset is [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime).
It replaces the browser's WebXR, so the session is real to the page and no
device is needed. It proves the page's logic. It does not prove comfort,
frame rate or controller feel on a device; that needs a person in a headset.

## What it does not do yet

- No map or terrain under the objects.
- No symbols beyond a color for friendly, hostile, neutral and unknown.
- No missions, files, chat or drawing. Those use the HTTPS API, not the stream.
- No image, chart or package. Everyone who can open the page sees what the
  relay's certificate can see, so it has to sit behind sign-in before it is
  deployed anywhere shared.
