// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// End to end, with no TAK Server and no headset.
//
// A stand-in for TAK Server's streaming port (TLS, client certificate
// required) sends Cursor on Target events. The relay connects to it the way
// it connects to the real one. A headless browser with an emulated Meta
// Quest 3 loads the viewer from the relay, enters a VR session, and the test
// reads where each object ended up in the room.

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { createServer } from "node:tls";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { parseEvent, splitEvents } from "../relay/cot.mjs";
import { toLocal, toTable } from "../web/geo.js";

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "tak-table-"));
const openssl = (...args) => execFileSync("openssl", args, { cwd: dir, stdio: "pipe" });

// One CA, a server certificate, a client certificate from that CA, and a
// client certificate from a different CA for the control.
function pki() {
  const ca = (name) =>
    openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", `/CN=${name}`,
      "-keyout", `${name}.key`, "-out", `${name}.pem`,
      "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign");
  const leaf = (name, issuer) => {
    openssl("req", "-newkey", "rsa:2048", "-nodes", "-subj", `/CN=${name}`, "-keyout", `${name}.key`, "-out", `${name}.csr`);
    openssl("x509", "-req", "-in", `${name}.csr`, "-CA", `${issuer}.pem`, "-CAkey", `${issuer}.key`,
      "-CAcreateserial", "-days", "1", "-out", `${name}.pem`);
  };
  ca("ca");
  ca("other-ca");
  leaf("server", "ca");
  leaf("client", "ca");
  leaf("stranger", "other-ca");
}

function cot({ uid, type = "a-f-G-U-C", lat, lon, hae = 0, callsign, staleSeconds = 120 }) {
  const now = new Date();
  const stale = new Date(now.getTime() + staleSeconds * 1000);
  const contact = callsign ? `<contact callsign="${callsign}"/>` : "";
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<event version="2.0" uid="${uid}" type="${type}" how="m-g" ` +
    `time="${now.toISOString()}" start="${now.toISOString()}" stale="${stale.toISOString()}">` +
    `<point lat="${lat}" lon="${lon}" hae="${hae}" ce="5" le="5"/><detail>${contact}</detail></event>\n`
  );
}

const deletion = (uid) =>
  cot({ uid: `delete-${uid}`, type: "t-x-d-d", lat: 0, lon: 0 }).replace("<detail>", `<detail><link uid="${uid}" relation="none" type="none"/>`);

let tak, relay, relayUrl, browser, page;
const clients = new Set();
const sendAll = (xml) => clients.forEach((socket) => socket.write(xml));

function startRelay(clientName) {
  const env = { ...process.env };
  delete env.LISTEN_HOST;
  const child = spawn(process.execPath, [join(here, "..", "relay", "server.mjs")], {
    env: {
      ...env,
      TAK_HOST: "127.0.0.1",
      TAK_PORT: String(tak.address().port),
      TAK_CLIENT_CERT: join(dir, `${clientName}.pem`),
      TAK_CLIENT_KEY: join(dir, `${clientName}.key`),
      TAK_CA: join(dir, "ca.pem"),
      LISTEN_PORT: "0",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const url = new Promise((resolve, reject) => {
    child.stdout.on("data", (chunk) => {
      const match = /listening on 127\.0\.0\.1:(\d+)/.exec(String(chunk));
      if (match) resolve(`http://127.0.0.1:${match[1]}`);
    });
    child.on("exit", (code) => reject(new Error(`relay exited with ${code}`)));
  });
  return { child, url };
}

async function until(read, accept, what, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await read();
    if (accept(last)) return last;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`timed out waiting for ${what}; last value ${JSON.stringify(last)}`);
}

const state = () => page.evaluate(() => window.takTable.state());
const marker = (snapshot, uid) => snapshot.markers.find((each) => each.uid === uid);

const ORIGIN = { lat: 38.8895, lon: -77.0353, hae: 0 };
const ALPHA = { uid: "alpha", lat: 38.8895, lon: -77.0353, callsign: "ALPHA" };
// About 1.1 km north and 0.87 km east of the origin.
const BRAVO = { uid: "bravo", type: "a-h-G", lat: 38.8995, lon: -77.0253, callsign: "BRAVO" };

before(async () => {
  pki();
  tak = createServer(
    {
      cert: readFileSync(join(dir, "server.pem")),
      key: readFileSync(join(dir, "server.key")),
      ca: readFileSync(join(dir, "ca.pem")),
      requestCert: true,
      rejectUnauthorized: true,
    },
    (socket) => {
      clients.add(socket);
      socket.on("close", () => clients.delete(socket));
      socket.on("error", () => {});
      socket.write(cot(ALPHA) + cot(BRAVO));
    },
  );
  await new Promise((resolve) => tak.listen(0, "127.0.0.1", resolve));
  relay = startRelay("client");
  relayUrl = await relay.url;
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  page = await browser.newPage();
  page.on("pageerror", (error) => console.error("page error:", error));
  await page.addInitScript({ path: join(here, ".build", "emulator.js") });
  await page.goto(`${relayUrl}/?origin=${ORIGIN.lat},${ORIGIN.lon}&scale=2000`);
});

after(async () => {
  await browser?.close();
  relay?.child.kill();
  tak?.close();
  clients.forEach((socket) => socket.destroy());
  rmSync(dir, { recursive: true, force: true });
});

test("events split and parse the way TAK Server sends them", () => {
  const { events, rest } = splitEvents(cot(ALPHA) + cot(BRAVO) + "<event uid='partial'");
  assert.equal(events.length, 2);
  assert.equal(rest.trim(), "<event uid='partial'");
  const parsed = parseEvent(events[1]);
  assert.deepEqual([parsed.uid, parsed.type, parsed.lat, parsed.lon, parsed.callsign], ["bravo", "a-h-G", 38.8995, -77.0253, "BRAVO"]);
  assert.equal(parseEvent('<event uid="x" type="a-f-G"><point lat="91" lon="0"/></event>'), undefined);
  assert.equal(parseEvent(deletion("alpha")).deletes, "alpha");
});

test("the relay is ready once it holds the TAK connection", async () => {
  const ready = await until(() => fetch(`${relayUrl}/readyz`).then((r) => r.status), (code) => code === 200, "relay ready");
  assert.equal(ready, 200);
});

test("the relay refuses anything that is not a read", async () => {
  const response = await fetch(`${relayUrl}/api/markers`, { method: "POST", body: "<event/>" });
  assert.equal(response.status, 405);
  assert.equal((await fetch(`${relayUrl}/../relay/server.mjs`)).status, 404);
});

test("objects from TAK appear on the table in a VR session", async () => {
  const flat = await until(state, (s) => s.markers.length === 2 && s.feed.connected, "two objects before VR");
  assert.equal(flat.presenting, false);

  await page.evaluate(() => window.takTable.enterVR());
  const vr = await until(state, (s) => s.presenting && s.frames > flat.frames + 5, "frames rendered in the VR session");
  assert.equal(vr.presenting, true);

  // The table's center is 1 m up and 0.9 m in front of the origin.
  const alpha = marker(vr, "alpha");
  assert.equal(alpha.callsign, "ALPHA");
  assert.equal(alpha.affiliation, "friendly");
  assert.ok(Math.abs(alpha.world.x) < 1e-6 && Math.abs(alpha.world.z + 0.9) < 1e-6, JSON.stringify(alpha.world));
  assert.ok(Math.abs(alpha.world.y - 1.02) < 1e-6);

  const expected = toTable(toLocal(ORIGIN, BRAVO), 2000);
  const bravo = marker(vr, "bravo");
  assert.equal(bravo.affiliation, "hostile");
  assert.ok(expected.x > 0.4 && expected.z < -0.5, "the fixture is north-east of the origin");
  assert.ok(Math.abs(bravo.world.x - expected.x) < 1e-6, `east: ${bravo.world.x} vs ${expected.x}`);
  assert.ok(Math.abs(bravo.world.z - (expected.z - 0.9)) < 1e-6, `north: ${bravo.world.z} vs ${expected.z - 0.9}`);
});

test("a moved object moves, and a deleted or stale one leaves", async () => {
  sendAll(cot({ ...BRAVO, lat: 38.8795 }));
  const moved = await until(state, (s) => marker(s, "bravo")?.world.z > -0.9, "bravo south of the origin");
  assert.ok(marker(moved, "bravo").world.z > -0.9);

  sendAll(deletion("bravo"));
  await until(state, (s) => !marker(s, "bravo"), "bravo removed by a delete event");

  sendAll(cot({ uid: "charlie", lat: 38.89, lon: -77.03, staleSeconds: 2 }));
  await until(state, (s) => Boolean(marker(s, "charlie")), "charlie shown");
  await until(state, (s) => !marker(s, "charlie"), "charlie removed when stale");
  assert.ok(marker(await state(), "alpha"), "alpha is still there");
});

test("control: a certificate from another CA gets nothing", async () => {
  const stranger = startRelay("stranger");
  try {
    const url = await stranger.url;
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const body = await fetch(`${url}/api/markers`).then((r) => r.json());
    assert.equal(body.status.connected, false);
    assert.equal(body.markers.length, 0);
    assert.equal((await fetch(`${url}/readyz`)).status, 503);
  } finally {
    stranger.child.kill();
  }
});
