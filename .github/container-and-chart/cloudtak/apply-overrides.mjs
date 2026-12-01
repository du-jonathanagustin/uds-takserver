// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Raises the version of npm libraries in CloudTAK's API that have published
// security fixes, without editing CloudTAK's source.
//
//   node apply-overrides.mjs apply  <api dir> <overrides.json>
//   node apply-overrides.mjs verify <api dir> <overrides.json>
//
// dependency-overrides.json is npm's own "overrides" format. A top-level name
// applies to every copy of that library. A nested entry applies to the copy
// one parent library uses. apply writes the file's content into the API's
// package.json; the Dockerfile then runs npm install, which resolves the tree
// again with those versions. verify reads the result and fails the build
// unless every listed library is at exactly the listed version, so an entry
// that npm ignored cannot pass as a fix.

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [mode, api, file] = process.argv.slice(2);
if (!["apply", "verify"].includes(mode) || !api || !file) {
  console.error("usage: apply-overrides.mjs apply|verify <api dir> <overrides.json>");
  process.exit(2);
}
const overrides = JSON.parse(readFileSync(file, "utf8"));
const read = (name) => JSON.parse(readFileSync(join(api, name), "utf8"));

if (mode === "apply") {
  const manifest = read("package.json");
  if (manifest.overrides) {
    // Upstream has none today. If it adds some, merging them is a decision
    // for a person, not for this script.
    console.error("CloudTAK's package.json now has its own overrides; review dependency-overrides.json against them");
    process.exit(1);
  }
  manifest.overrides = overrides;
  writeFileSync(join(api, "package.json"), `${JSON.stringify(manifest, null, 4)}\n`);

  // npm leaves a parent's own copy in place, marked invalid, when the shared
  // copy is already at the version the override asks for. Running npm dedupe
  // fixes that and also moves unrelated libraries. So drop only that one
  // nested copy here; the parent then loads the shared one.
  const lock = read("package-lock.json");
  for (const [name, value] of Object.entries(overrides)) {
    if (typeof value === "string") continue;
    for (const [child, version] of Object.entries(value)) {
      const nested = `node_modules/${name}/node_modules/${child}`;
      const shared = lock.packages[`node_modules/${child}`];
      if (lock.packages[nested] && lock.packages[nested].version !== version && shared?.version === version) {
        delete lock.packages[nested];
        rmSync(join(api, nested), { recursive: true, force: true });
        console.log(`${name} > ${child}: removed its own copy; it now uses the shared ${version}`);
      }
    }
  }
  writeFileSync(join(api, "package-lock.json"), `${JSON.stringify(lock, null, 2)}\n`);
  console.log(`wrote ${Object.keys(overrides).length} override entries`);
  process.exit(0);
}

// The lockfile names every installed copy by its path under node_modules.
const installed = read("package-lock.json").packages;
const copies = (suffix) => Object.entries(installed).filter(([path]) => path === suffix || path.endsWith(`/${suffix}`));
const problems = [];
let checked = 0;

function expect(label, found, version) {
  if (found.length === 0) problems.push(`${label}: not installed, so the entry does nothing`);
  for (const [path, entry] of found) {
    checked += 1;
    if (entry.version !== version) problems.push(`${label}: ${path} is ${entry.version}, expected ${version}`);
  }
}

for (const [name, value] of Object.entries(overrides)) {
  if (typeof value === "string") {
    expect(name, copies(`node_modules/${name}`), value);
    continue;
  }
  for (const [child, version] of Object.entries(value)) {
    if (typeof version !== "string") {
      problems.push(`${name} > ${child}: only one level of nesting is supported`);
      continue;
    }
    // The copy the parent loads: its own nested one, or else the shared one.
    const nested = copies(`node_modules/${name}/node_modules/${child}`);
    expect(`${name} > ${child}`, nested.length ? nested : copies(`node_modules/${child}`).filter(([path]) => path === `node_modules/${child}`), version);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${checked} installed copies match dependency-overrides.json`);
