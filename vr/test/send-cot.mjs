#!/usr/bin/env node
// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Sends Cursor on Target events to a TAK streaming port as one client.
// Usage: send-cot.mjs HOST PORT CERT KEY CA SECONDS 'uid,type,lat,lon,callsign' ...
import { readFileSync } from "node:fs";
import { connect } from "node:tls";

const [host, port, cert, key, ca, seconds, ...objects] = process.argv.slice(2);
const socket = connect({
  host,
  port: Number(port),
  cert: readFileSync(cert),
  key: readFileSync(key),
  ca: readFileSync(ca),
  checkServerIdentity: () => undefined,
});

function event(spec) {
  const [uid, type, lat, lon, callsign] = spec.split(",");
  const now = new Date();
  const stale = new Date(now.getTime() + 120_000);
  return (
    `<event version="2.0" uid="${uid}" type="${type}" how="m-g" time="${now.toISOString()}" ` +
    `start="${now.toISOString()}" stale="${stale.toISOString()}"><point lat="${lat}" lon="${lon}" hae="0" ce="5" le="5"/>` +
    `<detail><contact callsign="${callsign}"/></detail></event>\n`
  );
}

socket.on("secureConnect", () => {
  console.log("SENDER_CONNECTED");
  const send = () => objects.forEach((spec) => socket.write(event(spec)));
  send();
  const timer = setInterval(send, 2000);
  setTimeout(() => {
    clearInterval(timer);
    socket.end();
  }, Number(seconds) * 1000);
});
socket.on("error", (error) => {
  console.error(`sender: ${error.code ?? error.message}`);
  process.exit(1);
});
