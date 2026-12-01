// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Places positions on a flat table.
//
// The table is a local tangent plane around an origin: east is +x, north is
// -z, up is +y, which is how a WebXR scene is laid out when the viewer faces
// north. This is accurate to well under a percent over tens of kilometers,
// which is the area a table shows.

const EARTH_RADIUS_M = 6_371_008.8;
const RADIANS = Math.PI / 180;

export function toLocal(origin, position) {
  const east = (position.lon - origin.lon) * RADIANS * EARTH_RADIUS_M * Math.cos(origin.lat * RADIANS);
  const north = (position.lat - origin.lat) * RADIANS * EARTH_RADIUS_M;
  return { east, north, up: (position.hae ?? 0) - (origin.hae ?? 0) };
}

// Meters on the ground to meters on the table.
export function toTable(local, metersPerMeter) {
  return { x: local.east / metersPerMeter, y: local.up / metersPerMeter, z: -local.north / metersPerMeter };
}

export function centroid(positions) {
  if (positions.length === 0) return undefined;
  const sum = positions.reduce((total, p) => ({ lat: total.lat + p.lat, lon: total.lon + p.lon }), { lat: 0, lon: 0 });
  return { lat: sum.lat / positions.length, lon: sum.lon / positions.length, hae: 0 };
}

// MIL-STD-2525 affiliation from the second field of a CoT type: a-f-G-U-C.
export function affiliation(type) {
  const parts = type.split("-");
  if (parts[0] !== "a") return "other";
  switch (parts[1]) {
    case "f":
    case "a":
      return "friendly";
    case "h":
    case "s":
    case "j":
    case "k":
      return "hostile";
    case "n":
      return "neutral";
    default:
      return "unknown";
  }
}

export const COLORS = {
  friendly: 0x3fa9f5,
  hostile: 0xff4d4d,
  neutral: 0x4fd67a,
  unknown: 0xffd84d,
  other: 0xc8c8c8,
};
