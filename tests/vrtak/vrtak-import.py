#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Imports a TAK data package the way VR-TAK does and prints its connections.

Each step follows the VR-TAK source (TAK-Product-Center/VR):

- UVH_COTManager::LoadDataPackageFromDisk unzips the package, reads
  MANIFEST/manifest.xml and registers every Content entry.
- UGame_EntityHandler_COT copies each .pref and .p12 file, by file name only,
  into the Connections directory.
- UVH_COTManager::LoadConnectionInfos reads each .pref there: the cot_streams
  preference, its count, and for each index description, enabled,
  connectString (host:port:ssl or quic), certificateLocation, clientPassword,
  caLocation and caPassword. Only the last path element of a location is used.
- UVH_COTConnectionInfo::CreatePEMs runs openssl pkcs12 on both stores.

usage: vrtak-import.py PACKAGE.zip WORKDIR
Prints one JSON object per connection. Exits 1 on anything VR-TAK would
refuse or leave unconnected.
"""
import json
import pathlib
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile


def fail(message):
    print("vrtak-import: " + message, file=sys.stderr)
    sys.exit(1)


def main():
    package, work = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    extracted, connections = work / "extracted", work / "Connections"
    for directory in (extracted, connections):
        shutil.rmtree(directory, ignore_errors=True)
        directory.mkdir(parents=True)
    with zipfile.ZipFile(package) as archive:
        archive.extractall(extracted)

    manifest = extracted / "MANIFEST" / "manifest.xml"
    if not manifest.is_file():
        fail("no MANIFEST/manifest.xml: VR-TAK does not handle the package")
    contents = ET.parse(manifest).getroot().find("Contents")
    entries = [node.get("zipEntry") for node in contents] if contents is not None else []
    for entry in entries:
        source = extracted / entry
        if not source.is_file():
            fail(f"the manifest names {entry}, which is not in the package")
        if source.suffix.lower() in (".pref", ".p12"):
            shutil.copy(source, connections / source.name)

    found = []
    for pref in sorted(connections.glob("*.pref")):
        root = ET.parse(pref).getroot()
        for preference in root:
            if (preference.get("name") or "").lower() != "cot_streams":
                continue
            values = {entry.get("key"): entry.text or "" for entry in preference}
            for index in range(int(values.get("count", "0"))):
                def value(key):
                    return values.get(f"{key}{index}", "")
                parts = value("connectString").split(":")
                if len(parts) != 3 or parts[2].lower() not in ("ssl", "quic"):
                    fail(f"connectString {value('connectString')!r} is not host:port:ssl or host:port:quic")
                connection = {
                    "name": value("description"),
                    "connectAtStart": value("enabled").lower() == "true",
                    "host": parts[0],
                    "port": int(parts[1]),
                    "protocol": parts[2].lower(),
                    "clientCertificate": value("certificateLocation").split("/")[-1],
                    "clientPassword": value("clientPassword"),
                    "certificateAuthority": value("caLocation").split("/")[-1],
                    "caPassword": value("caPassword"),
                }
                directory = connections / connection["name"]
                directory.mkdir(exist_ok=True)
                for key in ("clientCertificate", "certificateAuthority"):
                    source = connections / connection[key]
                    if not source.is_file():
                        fail(f"{pref.name} names {connection[key]}, which the package did not bring")
                    shutil.copy(source, directory / source.name)
                # CreatePEMs: the three conversions VR-TAK runs before it connects.
                for arguments, output in (
                    (["-in", connection["clientCertificate"], "-passin", "pass:" + connection["clientPassword"], "-nodes", "-nocerts"], "key.pem"),
                    (["-in", connection["clientCertificate"], "-passin", "pass:" + connection["clientPassword"], "-clcerts", "-nokeys"], "cert.pem"),
                    (["-in", connection["certificateAuthority"], "-passin", "pass:" + connection["caPassword"], "-cacerts", "-nokeys"], "caCert.pem"),
                ):
                    done = subprocess.run(["openssl", "pkcs12", *arguments, "-out", output], cwd=directory, capture_output=True, text=True)
                    if done.returncode != 0 or not (directory / output).read_text().strip():
                        fail(f"openssl could not write {output}: {done.stderr.strip()}")
                connection["directory"] = str(directory)
                found.append(connection)
    if not found:
        fail("the package holds no connection VR-TAK would create")
    for connection in found:
        print(json.dumps(connection))


if __name__ == "__main__":
    main()
