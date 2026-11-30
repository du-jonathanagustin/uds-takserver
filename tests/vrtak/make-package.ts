// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Writes the data package the TakClient operator would issue, using its own
// exporter code, for a certificate signed by the CA given.
//
// usage: tsx make-package.ts CA.pem CA.key CALLSIGN HOST PASSWORD OUT.zip
import { readFileSync, writeFileSync } from "node:fs";
import { dataPackage, issue, loadCa } from "../../pepr/capabilities/takclient-pki";

const [caPem, caKey, callsign, host, password, out] = process.argv.slice(2);
const ca = loadCa(readFileSync(caPem, "utf8"), readFileSync(caKey, "utf8"), "");
const issued = issue(ca, callsign, 1, new Date());
writeFileSync(out, dataPackage({ callsign, host, issued, ca, password }));
