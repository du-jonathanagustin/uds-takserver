// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Cursor on Target parsing for the relay.
//
// TAK Server sends one <event> element after another on the streaming port,
// with nothing between them that can be relied on. The relay needs six fields
// from each one, so this reads them with patterns and does not build a tree.

const END = "</event>";

// Splits a growing buffer into complete events. Returns the events and the
// remainder that has not ended yet.
export function splitEvents(buffer) {
  const events = [];
  let rest = buffer;
  for (;;) {
    const end = rest.indexOf(END);
    if (end === -1) break;
    const start = rest.lastIndexOf("<event", end);
    if (start !== -1) events.push(rest.slice(start, end + END.length));
    rest = rest.slice(end + END.length);
  }
  return { events, rest };
}

function unescape(value) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function attribute(tag, name) {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return match ? unescape(match[1] ?? match[2]) : undefined;
}

function openingTag(xml, element) {
  const match = new RegExp(`<${element}(\\s[^>]*)?/?>`).exec(xml);
  return match ? match[0] : undefined;
}

function number(value) {
  if (value === undefined || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// Returns what the viewer needs from one event, or undefined when the event
// has no usable identity or position.
export function parseEvent(xml) {
  const event = openingTag(xml, "event");
  const point = openingTag(xml, "point");
  if (!event || !point) return undefined;
  const uid = attribute(event, "uid");
  const type = attribute(event, "type");
  const lat = number(attribute(point, "lat"));
  const lon = number(attribute(point, "lon"));
  if (!uid || !type || lat === undefined || lon === undefined) return undefined;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return undefined;
  const contact = openingTag(xml, "contact");
  const track = openingTag(xml, "track");
  const stale = Date.parse(attribute(event, "stale") ?? "");
  const link = openingTag(xml, "link");
  return {
    uid,
    type,
    lat,
    lon,
    // 9999999 is the CoT value for "height unknown".
    hae: (() => {
      const hae = number(attribute(point, "hae"));
      return hae === undefined || hae >= 9999999 ? undefined : hae;
    })(),
    callsign: contact ? attribute(contact, "callsign") : undefined,
    course: track ? number(attribute(track, "course")) : undefined,
    speed: track ? number(attribute(track, "speed")) : undefined,
    stale: Number.isFinite(stale) ? stale : undefined,
    // A delete event names the object to remove in its link element.
    deletes: type === "t-x-d-d" && link ? attribute(link, "uid") : undefined,
  };
}

// Connection keep-alive and control traffic. Nothing to draw.
export function isControl(type) {
  return type.startsWith("t-x-c") || type.startsWith("t-x-takp");
}

export function ping(uid, now = new Date()) {
  const time = now.toISOString();
  const stale = new Date(now.getTime() + 60_000).toISOString();
  return (
    `<event version="2.0" uid="${uid}-ping" type="t-x-c-t" how="h-g-i-g-o" time="${time}" start="${time}" stale="${stale}">` +
    `<point lat="0" lon="0" hae="0" ce="9999999" le="9999999"/></event>`
  );
}
