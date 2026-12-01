#!/usr/bin/env node
// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Relay between TAK Server and the browser viewer.
//
// A browser cannot open TAK Server's streaming port: it is raw TLS with a
// client certificate, not HTTP. The relay holds that connection with the
// certificate of one TakClient, keeps the latest position of every object it
// hears about, and serves the viewer page plus a feed of changes.
//
// It only listens. Nothing a browser sends reaches TAK Server.

import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { connect } from "node:tls";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isControl, parseEvent, ping, splitEvents } from "./cot.mjs";

const here = dirname(fileURLToPath(import.meta.url));

function setting(name, fallback) {
  const value = process.env[name];
  if (value !== undefined && value !== "") return value;
  if (fallback !== undefined) return fallback;
  console.error(`${name} is required`);
  process.exit(2);
}

const config = {
  takHost: setting("TAK_HOST"),
  takPort: Number(setting("TAK_PORT", "8089")),
  // Checked against the server certificate only when set. TAK clients verify
  // that the certificate chains to the deployment's own CA and do not compare
  // names, and TAK Server certificates often carry no name a client would use.
  takServerName: process.env.TAK_SERVER_NAME || undefined,
  cert: setting("TAK_CLIENT_CERT"),
  key: setting("TAK_CLIENT_KEY"),
  ca: setting("TAK_CA"),
  listenHost: setting("LISTEN_HOST", "127.0.0.1"),
  listenPort: Number(setting("LISTEN_PORT", "8080")),
  webRoot: setting("WEB_ROOT", join(here, "..", "web", "dist")),
  uid: setting("RELAY_UID", "vr-relay"),
  // An object with no stale time is dropped after this long without an update.
  defaultLifetimeMs: Number(setting("DEFAULT_LIFETIME_SECONDS", "300")) * 1000,
  maxMarkers: Number(setting("MAX_MARKERS", "5000")),
};

const markers = new Map();
const listeners = new Set();
const status = { connected: false, since: null, lastError: null, received: 0 };

function publish(message) {
  const line = `data: ${JSON.stringify(message)}\n\n`;
  for (const response of listeners) response.write(line);
}

function remove(uid) {
  if (markers.delete(uid)) publish({ remove: uid });
}

function accept(xml) {
  const event = parseEvent(xml);
  if (!event) return;
  status.received += 1;
  if (event.deletes) return remove(event.deletes);
  if (isControl(event.type)) return;
  const now = Date.now();
  if (event.stale !== undefined && event.stale <= now) return remove(event.uid);
  if (!markers.has(event.uid) && markers.size >= config.maxMarkers) return;
  const marker = {
    uid: event.uid,
    type: event.type,
    lat: event.lat,
    lon: event.lon,
    hae: event.hae,
    callsign: event.callsign,
    course: event.course,
    speed: event.speed,
    expires: event.stale ?? now + config.defaultLifetimeMs,
  };
  markers.set(marker.uid, marker);
  publish({ marker });
}

setInterval(() => {
  const now = Date.now();
  for (const marker of markers.values()) if (marker.expires <= now) remove(marker.uid);
}, 1000).unref();

let retryMs = 1000;

function connectToTak() {
  let buffer = "";
  let keepAlive;
  const socket = connect({
    host: config.takHost,
    port: config.takPort,
    cert: readFileSync(config.cert),
    key: readFileSync(config.key),
    ca: readFileSync(config.ca),
    servername: config.takServerName,
    checkServerIdentity: config.takServerName ? undefined : () => undefined,
  });
  socket.setEncoding("utf8");
  socket.on("secureConnect", () => {
    status.connected = true;
    status.since = new Date().toISOString();
    status.lastError = null;
    retryMs = 1000;
    console.log(`connected to ${config.takHost}:${config.takPort}`);
    publish({ status: { connected: true } });
    socket.write(ping(config.uid));
    keepAlive = setInterval(() => socket.write(ping(config.uid)), 30_000);
  });
  socket.on("data", (chunk) => {
    buffer += chunk;
    const { events, rest } = splitEvents(buffer);
    // A peer that never ends an event must not grow the buffer without limit.
    buffer = rest.length > 1_000_000 ? "" : rest;
    for (const xml of events) accept(xml);
  });
  socket.on("error", (error) => {
    status.lastError = error.code ?? error.message;
  });
  socket.on("close", () => {
    clearInterval(keepAlive);
    if (status.connected) publish({ status: { connected: false } });
    status.connected = false;
    console.log(`disconnected (${status.lastError ?? "closed"}); retrying in ${retryMs} ms`);
    setTimeout(connectToTak, retryMs).unref();
    retryMs = Math.min(retryMs * 2, 30_000);
  });
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

const headers = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  // The page asks for a headset session, so it has to be allowed to.
  "Permissions-Policy": "xr-spatial-tracking=(self)",
};

async function serveFile(pathname, response) {
  const relative = normalize(pathname === "/" ? "/index.html" : pathname);
  const file = join(config.webRoot, relative);
  if (!file.startsWith(config.webRoot + sep)) return notFound(response);
  try {
    const body = await readFile(file);
    response.writeHead(200, {
      ...headers,
      "Content-Type": types[extname(file)] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    response.end(body);
  } catch {
    notFound(response);
  }
}

function notFound(response) {
  response.writeHead(404, { ...headers, "Content-Type": "text/plain" });
  response.end("not found\n");
}

function json(response, code, body) {
  response.writeHead(code, { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { ...headers, Allow: "GET, HEAD" });
    return response.end();
  }
  const { pathname } = new URL(request.url, "http://relay");
  if (pathname === "/healthz") return json(response, 200, { ok: true });
  if (pathname === "/readyz") return json(response, status.connected ? 200 : 503, status);
  if (pathname === "/api/markers") return json(response, 200, { status, markers: [...markers.values()] });
  if (pathname === "/api/events") {
    response.writeHead(200, {
      ...headers,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    });
    response.write(`data: ${JSON.stringify({ status: { connected: status.connected } })}\n\n`);
    for (const marker of markers.values()) response.write(`data: ${JSON.stringify({ marker })}\n\n`);
    listeners.add(response);
    const beat = setInterval(() => response.write(": keep-alive\n\n"), 15_000);
    request.on("close", () => {
      clearInterval(beat);
      listeners.delete(response);
    });
    return;
  }
  return serveFile(pathname, response);
});

server.listen(config.listenPort, config.listenHost, () => {
  console.log(`listening on ${config.listenHost}:${server.address().port}`);
  connectToTak();
});

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(0));
