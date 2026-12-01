// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// TAK table: the objects TAK Server knows about, on a table you can stand at.
//
// On a desktop it is a 3D view you orbit with the mouse. In a headset it is a
// table one meter across in front of you. The page only reads: positions come
// from the relay's feed and nothing is sent back.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { VRButton } from "three/addons/webxr/VRButton.js";
import { affiliation, centroid, COLORS, toLocal, toTable } from "./geo.js";

const query = new URLSearchParams(location.search);
const TABLE_HEIGHT = 1.0;
const TABLE_SIZE = 1.2;

function originFromQuery() {
  const [lat, lon] = (query.get("origin") ?? "").split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon, hae: 0 } : undefined;
}

const view = {
  origin: originFromQuery(),
  // Ground meters shown per table meter. Chosen from the data unless given.
  scale: Number(query.get("scale")) || undefined,
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType("local-floor");
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10151c);
scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 2.2));

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 100);
camera.position.set(0, TABLE_HEIGHT + 0.75, 0.25);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, TABLE_HEIGHT, -0.9);
controls.update();

// The table sits in front of someone standing at the origin, facing north.
const table = new THREE.Group();
table.position.set(0, TABLE_HEIGHT, -0.9);
scene.add(table);
const grid = new THREE.GridHelper(TABLE_SIZE, 12, 0x5a7a99, 0x2a3a4a);
table.add(grid);
const north = new THREE.Mesh(
  new THREE.ConeGeometry(0.02, 0.06, 12),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
);
north.rotation.x = -Math.PI / 2;
north.position.set(0, 0.001, -TABLE_SIZE / 2 - 0.05);
table.add(north);

const markers = new Map();
const cone = new THREE.ConeGeometry(0.012, 0.04, 12);

function label(text) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const font = "600 40px system-ui, sans-serif";
  context.font = font;
  canvas.width = Math.ceil(context.measureText(text).width) + 24;
  canvas.height = 56;
  context.font = font;
  context.fillStyle = "rgba(16, 21, 28, 0.8)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ffffff";
  context.textBaseline = "middle";
  context.fillText(text, 12, canvas.height / 2);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }),
  );
  const height = 0.022;
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  sprite.position.y = 0.06;
  return sprite;
}

function chooseView() {
  const positions = [...markers.values()].map((entry) => entry.data);
  if (!view.origin) view.origin = centroid(positions);
  if (!view.origin || view.scale) return;
  // Fit the farthest object inside the table with a margin; never closer than
  // one kilometer across so a single object does not fill the table.
  let farthest = 500;
  for (const position of positions) {
    const local = toLocal(view.origin, position);
    farthest = Math.max(farthest, Math.abs(local.east), Math.abs(local.north));
  }
  view.scale = (farthest * 1.25) / (TABLE_SIZE / 2);
}

function place(entry) {
  if (!view.origin || !view.scale) return;
  const spot = toTable(toLocal(view.origin, entry.data), view.scale);
  entry.object.position.set(spot.x, Math.max(0, spot.y) + 0.02, spot.z);
  entry.object.visible = Math.abs(spot.x) <= TABLE_SIZE / 2 && Math.abs(spot.z) <= TABLE_SIZE / 2;
}

function upsert(data) {
  let entry = markers.get(data.uid);
  if (!entry) {
    const object = new THREE.Group();
    object.name = data.uid;
    const body = new THREE.Mesh(cone, new THREE.MeshLambertMaterial());
    body.rotation.x = Math.PI;
    object.add(body);
    table.add(object);
    entry = { object, body, data, text: undefined };
    markers.set(data.uid, entry);
  }
  entry.data = data;
  entry.body.material.color.setHex(COLORS[affiliation(data.type)]);
  const text = data.callsign ?? data.uid;
  if (entry.text !== text) {
    if (entry.sprite) entry.object.remove(entry.sprite);
    entry.sprite = label(text);
    entry.object.add(entry.sprite);
    entry.text = text;
  }
  const hadView = Boolean(view.origin && view.scale);
  chooseView();
  if (hadView) place(entry);
  else for (const each of markers.values()) place(each);
}

function remove(uid) {
  const entry = markers.get(uid);
  if (!entry) return;
  table.remove(entry.object);
  markers.delete(uid);
}

const feed = { connected: false, open: false };
const source = new EventSource("api/events");
source.onopen = () => (feed.open = true);
source.onerror = () => (feed.open = false);
source.onmessage = (message) => {
  const update = JSON.parse(message.data);
  if (update.marker) upsert(update.marker);
  if (update.remove) remove(update.remove);
  if (update.status) feed.connected = update.status.connected;
  banner();
};

const note = document.getElementById("status");
function banner() {
  note.textContent = feed.connected
    ? `${markers.size} object${markers.size === 1 ? "" : "s"}`
    : "Not connected to TAK Server";
}

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let frames = 0;
renderer.setAnimationLoop(() => {
  frames += 1;
  renderer.render(scene, camera);
});

// Read by the tests, and handy in the console.
window.takTable = {
  state() {
    const world = new THREE.Vector3();
    return {
      presenting: renderer.xr.isPresenting,
      frames,
      feed: { ...feed },
      origin: view.origin,
      scale: view.scale,
      markers: [...markers.values()].map((entry) => {
        entry.object.getWorldPosition(world);
        return {
          uid: entry.data.uid,
          callsign: entry.text,
          affiliation: affiliation(entry.data.type),
          visible: entry.object.visible,
          world: { x: world.x, y: world.y, z: world.z },
        };
      }),
    };
  },
  async enterVR() {
    const session = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] });
    await renderer.xr.setSession(session);
  },
};
