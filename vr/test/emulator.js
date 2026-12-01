// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Loaded into the page before its own scripts by the tests. It replaces the
// browser's WebXR with an emulated Meta Quest 3, so a headless browser with no
// headset can enter a VR session and render it.
import { XRDevice, metaQuest3 } from "iwer";

const device = new XRDevice(metaQuest3);
// Without forceInstall the emulator steps aside for the browser's own WebXR,
// which in a headless browser exists and has no device behind it.
device.installRuntime({ forceInstall: true });
window.emulatedHeadset = device;
