// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Loads the viewer from a running relay in a headless browser with an
// emulated headset, enters VR, and requires three objects whose uid starts
// with the given marker. Optionally saves a picture of the desktop view.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const [url, marker, screenshot] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript({ path: join(here, ".build", "emulator.js") });
  await page.goto(`${url}/?origin=38.8895,-77.0353&scale=2500`);
  const mine = (state) => state.markers.filter((each) => each.uid.startsWith(marker));
  await page.waitForFunction(
    (prefix) => window.takTable.state().markers.filter((each) => each.uid.startsWith(prefix)).length === 3,
    marker,
    { timeout: 60_000 },
  );
  if (screenshot) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: screenshot });
  }
  await page.evaluate(() => window.takTable.enterVR());
  await page.waitForFunction(() => window.takTable.state().presenting, null, { timeout: 15_000 });
  const state = await page.evaluate(() => window.takTable.state());
  const found = mine(state);
  const by = Object.fromEntries(found.map((each) => [each.callsign, each]));
  const problems = [];
  if (by.ALPHA?.affiliation !== "friendly") problems.push("ALPHA is not shown as friendly");
  if (by.BRAVO?.affiliation !== "hostile") problems.push("BRAVO is not shown as hostile");
  if (by.CHARLIE?.affiliation !== "neutral") problems.push("CHARLIE is not shown as neutral");
  // BRAVO is north-east of ALPHA and CHARLIE is south-west of it.
  if (!(by.BRAVO?.world.x > by.ALPHA?.world.x && by.BRAVO?.world.z < by.ALPHA?.world.z)) problems.push("BRAVO is not north-east of ALPHA");
  if (!(by.CHARLIE?.world.x < by.ALPHA?.world.x && by.CHARLIE?.world.z > by.ALPHA?.world.z)) problems.push("CHARLIE is not south-west of ALPHA");
  if (problems.length) {
    console.error(`FAIL: ${problems.join("; ")}\n${JSON.stringify(found)}`);
    process.exit(1);
  }
  console.log(`ok: in a VR session the table shows ${found.map((each) => each.callsign).sort().join(", ")} from TAK Server, placed and colored correctly`);
} finally {
  await browser.close();
}
