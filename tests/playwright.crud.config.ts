/**
 * Copyright 2026 uds-takserver authors
 * SPDX-License-Identifier: GPL-3.0-only
 */

// The TAK Server API suite: create, read, update and delete journeys for each
// resource, plus a test per operation in the OpenAPI document the server
// publishes. Separate from playwright.config.ts so `playwright test` never
// picks it up: these tests write to the server they run against, and the
// api project runs only when RUN_TAK_API_MUTATION_E2E=1.
import { defineConfig } from "@playwright/test";

const fedhubBaseURL = process.env.FEDHUB_BASE_URL || "https://localhost:9100";
const fedhubCert = process.env.FEDHUB_CLIENT_CERT;
const fedhubKey = process.env.FEDHUB_CLIENT_KEY;

export default defineConfig({
  testDir: "./crud/tests",
  testMatch: /.*\.spec\.ts/,
  // One worker: several journeys edit the same server-wide settings
  // (federation, retention, quality of service) and read them back.
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [
    ["html", { outputFolder: ".playwright/crud-report", open: "never" }],
    ["list"],
  ],
  outputDir: ".playwright/crud",
  use: {
    ignoreHTTPSErrors: true,
    trace: "off",
  },
  projects: [
    // Fails unless RUN_TAK_API_MUTATION_E2E=1, which skips the api project.
    { name: "consent", testDir: "./crud/tests", testMatch: /consent\.setup\.ts/ },
    { name: "api", testDir: "./crud/tests/api", dependencies: ["consent"] },
    // Federation Hub admin API. It has no password login: the hub authorizes
    // the client certificate named in its authorized_users.yml.
    {
      name: "fedhub",
      testDir: "./crud/tests/fedhub",
      use: {
        baseURL: fedhubBaseURL,
        clientCertificates:
          fedhubCert && fedhubKey
            ? [{ origin: new URL(fedhubBaseURL).origin, certPath: fedhubCert, keyPath: fedhubKey }]
            : [],
      },
    },
  ],
});
