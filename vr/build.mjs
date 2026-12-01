// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Bundles the viewer into web/dist, and the headset emulator the tests load.
import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

await mkdir("web/dist", { recursive: true });
await build({
  entryPoints: ["web/app.js"],
  bundle: true,
  format: "esm",
  minify: true,
  outfile: "web/dist/app.js",
  logLevel: "error",
});
await copyFile("web/index.html", "web/dist/index.html");
await build({
  entryPoints: ["test/emulator.js"],
  bundle: true,
  format: "iife",
  outfile: "test/.build/emulator.js",
  logLevel: "error",
});
