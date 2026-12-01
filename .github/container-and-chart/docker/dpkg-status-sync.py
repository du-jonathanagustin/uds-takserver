#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Bring an image's per-package dpkg records in line with what is installed.

Docker Hardened Images keep two records of installed Debian packages:
/var/lib/dpkg/status, which dpkg writes, and /var/lib/dpkg/status.d/<package>,
one file per package, which image scanners read. Copa upgrades packages with
dpkg, so status changes and status.d does not. The image then runs the fixed
package while Trivy and Grype report the old version.

  dpkg-status-sync.py <status file> <status.d directory> <output directory>

Writes, into the output directory, a new record for each package whose
status.d file names a different version than status does. Prints one line per
record written. A package with no status.d file is left alone: this corrects
records, it does not add them.
"""
import sys
from pathlib import Path


def stanzas(text):
    """Each package paragraph as a list of its lines, continuation lines kept."""
    for block in text.split("\n\n"):
        lines = [line for line in block.split("\n") if line]
        if lines:
            yield lines


def field(lines, name):
    prefix = name + ":"
    for line in lines:
        if line.startswith(prefix):
            return line[len(prefix):].strip()
    return None


def without_status(lines):
    """status.d records carry no Status field; drop it and its continuations."""
    kept, skipping = [], False
    for line in lines:
        if line.startswith("Status:"):
            skipping = True
            continue
        if skipping and line[:1] in (" ", "\t"):
            continue
        skipping = False
        kept.append(line)
    return kept


def installed(status_text):
    result = {}
    for lines in stanzas(status_text):
        name, state = field(lines, "Package"), field(lines, "Status")
        if name and state and state.split()[-1] == "installed":
            result[name] = lines
    return result


def stale(status_text, records):
    """{file name: new record text} for records whose version is not the installed one."""
    current = installed(status_text)
    changed = {}
    for file_name, text in sorted(records.items()):
        lines = next(stanzas(text), None)
        if not lines:
            continue
        name = field(lines, "Package")
        if name not in current:
            continue
        was, now = field(lines, "Version"), field(current[name], "Version")
        if was and now and was != now:
            changed[file_name] = ("\n".join(without_status(current[name])) + "\n", name, was, now)
    return changed


def main(argv):
    if len(argv) != 4:
        print(__doc__, file=sys.stderr)
        return 2
    status, directory, output = Path(argv[1]), Path(argv[2]), Path(argv[3])
    records = {}
    for path in sorted(directory.iterdir()):
        # Side files such as <package>.md5sums are not package records.
        if path.is_file() and not path.is_symlink() and not path.name.endswith(".md5sums"):
            records[path.name] = path.read_text(encoding="utf-8", errors="replace")
    output.mkdir(parents=True, exist_ok=True)
    for file_name, (text, name, was, now) in stale(status.read_text(encoding="utf-8", errors="replace"), records).items():
        (output / file_name).write_text(text, encoding="utf-8")
        print(f"{name}: {was} -> {now}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
