#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Write the third-party notice for the Federation Hub image.

The four Federation Hub archives bundle a few hundred libraries. Upstream's
THIRDPARTY.md lists some of them, often at another version. This reads what is
actually in the archives and writes, for every bundled library:

  - its file name, and the license it declares;
  - where that declaration came from: the library's own Maven POM, its
    manifest, or the reviewed table in third-party-licenses.tsv;
  - any LICENSE and NOTICE files the library carries, copied out unchanged.

A library that declares no license and is not in the table stops the build, so
a dependency change cannot ship an unaccounted library.

    third-party-notice.py <jars-dir> <reviewed.tsv> <output-dir>
"""
import io
import re
import sys
import zipfile
from pathlib import Path

LICENSE_FILE = re.compile(r"^(META-INF/)?(LICEN[SC]E|NOTICE|COPYING)[^/]*$", re.IGNORECASE)
VERSION = re.compile(r"-(\d[^/]*?)\.jar$")


def pom_licenses(xml):
    block = re.search(r"<licenses>(.*?)</licenses>", xml, flags=re.S)
    if not block:
        return None
    names = re.findall(r"<name>\s*(.*?)\s*</name>", block.group(1), flags=re.S)
    return "; ".join(" ".join(n.split()) for n in names) or None


def manifest_license(text):
    unfolded = text.replace("\r\n ", "").replace("\n ", "")
    match = re.search(r"^Bundle-License:\s*(.+)$", unfolded, flags=re.M)
    return " ".join(match.group(1).split()) if match else None


KNOWN_TEXTS = (
    ("Apache License, Version 2.0", ("Apache License", "Version 2.0")),
    ("Eclipse Public License 2.0", ("Eclipse Public License", "v 2.0")),
    ("Eclipse Public License 1.0", ("Eclipse Public License", "v 1.0")),
    ("Eclipse Distribution License 1.0", ("Eclipse Distribution License",)),
    ("GNU Lesser General Public License", ("GNU LESSER GENERAL PUBLIC LICENSE",)),
    ("MIT License", ("Permission is hereby granted, free of charge",)),
    ("BSD License", ("Redistribution and use in source and binary forms",)),
    ("Bouncy Castle License (MIT)", ("Legion of the Bouncy Castle",)),
    ("Unicode License", ("Unicode, Inc.",)),
)


def recognize(texts):
    """Name the licenses whose text a library carries, or None when none is recognized."""
    found = []
    for text in texts:
        squeezed = " ".join(text.split())
        for name, markers in KNOWN_TEXTS:
            if all(marker in squeezed for marker in markers) and name not in found:
                found.append(name)
    return "; ".join(found) or None


def artifact(name):
    """The file name without its version, which is what the reviewed table keys on."""
    return VERSION.sub("", name) if VERSION.search(name) else name[: -len(".jar")]


def read_reviewed(path):
    reviewed = {}
    for number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        fields = line.split("\t")
        if len(fields) != 3:
            sys.exit(f"{path}:{number}: expected artifact, license and source separated by tabs")
        reviewed[fields[0]] = (fields[1], fields[2])
    return reviewed


def main():
    jars_dir, reviewed_path, out_dir = sys.argv[1:4]
    reviewed = read_reviewed(reviewed_path)
    out = Path(out_dir)
    (out / "files").mkdir(parents=True, exist_ok=True)

    libraries = {}
    for archive in sorted(Path(jars_dir).iterdir()):
        if archive.suffix not in (".jar", ".war"):
            continue
        with zipfile.ZipFile(archive) as outer:
            for entry in outer.namelist():
                if not entry.endswith(".jar") or "/lib/" not in entry:
                    continue
                name = entry.rsplit("/", 1)[-1]
                record = libraries.setdefault(name, {"in": set()})
                record["in"].add(archive.name)
                if "license" in record:
                    continue
                with zipfile.ZipFile(io.BytesIO(outer.read(entry))) as inner:
                    names = inner.namelist()
                    declared = source = None
                    for member in names:
                        if member.startswith("META-INF/maven/") and member.endswith("/pom.xml"):
                            declared = pom_licenses(inner.read(member).decode("utf-8", "replace"))
                            source = "the library's Maven POM" if declared else None
                            break
                    if not declared and "META-INF/MANIFEST.MF" in names:
                        declared = manifest_license(inner.read("META-INF/MANIFEST.MF").decode("utf-8", "replace"))
                        source = "the library's manifest" if declared else None
                    carried = sorted(member for member in names if LICENSE_FILE.match(member))
                    if not declared:
                        # Many libraries inherit the POM license from a parent
                        # that is not in the jar, and carry the license text
                        # itself instead.
                        texts = [inner.read(m).decode("utf-8", "replace") for m in carried
                                 if not m.rsplit("/", 1)[-1].upper().startswith("NOTICE")]
                        declared = recognize(texts)
                        source = "the license file the library carries" if declared else None
                    for member in carried:
                        target = out / "files" / name[: -len(".jar")] / member.replace("/", "_")
                        target.parent.mkdir(parents=True, exist_ok=True)
                        target.write_bytes(inner.read(member))
                    record.update(license=declared, source=source, carried=carried)

    missing = []
    unused = set(reviewed)
    for name, record in libraries.items():
        key = artifact(name)
        if key in reviewed:
            unused.discard(key)
            if not record["license"]:
                record["license"], record["source"] = reviewed[key][0], f"reviewed: {reviewed[key][1]}"
        if not record["license"]:
            missing.append(name)
    if missing:
        sys.exit(
            "these bundled libraries declare no license and are not in "
            f"{Path(reviewed_path).name}:\n  " + "\n  ".join(sorted(missing))
        )
    if unused:
        sys.exit(
            f"{Path(reviewed_path).name} names libraries the image does not bundle:\n  "
            + "\n  ".join(sorted(unused))
        )

    lines = [
        "# Third-party libraries in this image",
        "",
        f"The Federation Hub archives bundle {len(libraries)} libraries. This list is generated from the",
        "archives when the image is built, so it names what is in the image and not what a",
        "build file asks for.",
        "",
        "- **License:** what the library declares. A library can offer a choice of licenses.",
        "- **Declared in:** the library's own Maven POM or manifest, or `reviewed`, which means",
        "  the library declares nothing itself and the license was taken from the named source.",
        "- **Files:** the LICENSE and NOTICE files the library carries are copied unchanged to",
        "  `files/<library>/` beside this list.",
        "",
        "| Library | License | Declared in | Files |",
        "| --- | --- | --- | --- |",
    ]
    for name in sorted(libraries, key=str.lower):
        record = libraries[name]
        lines.append(
            f"| `{name}` | {record['license'].replace('|', '/')} | {record['source']} | {len(record['carried'])} |"
        )
    (out / "THIRD-PARTY.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"third-party notice: {len(libraries)} libraries, "
          f"{sum(1 for r in libraries.values() if r['carried'])} carry their own license files")


if __name__ == "__main__":
    main()
