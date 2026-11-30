#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Write the element and attribute names TAK Server's CoreConfig.xsd defines.

The config chart lets values set any CoreConfig element under
`coreConfig.sections`. TAK Server loads the file without validating it and
drops names its schema does not define, so a misspelled value would install
cleanly and do nothing. The chart checks every name against this file and
fails the render on one the schema does not have.

The output is keyed by element path from <Configuration>, for example
`email/whitelist`. Each entry lists its attributes with a coarse type
(boolean, integer, number or string), the attributes the schema requires, the
attributes no server code reads, its child elements and whether each may
repeat, and whether the element carries text.

Usage:
  coreconfig-schema.py            write charts/takserver/files/config/coreconfig-schema.json
  coreconfig-schema.py --check    fail if that file is not what the XSD gives
"""

import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
XSD = ROOT / "upstream/takserver/src/takserver-common/src/main/xsd/CoreConfig.xsd"
OUT = ROOT / "charts/takserver/files/config/coreconfig-schema.json"
SOURCE = ROOT / "upstream/takserver/src"
XS = "{http://www.w3.org/2001/XMLSchema}"

INTEGERS = {"int", "integer", "long", "short", "byte", "positiveInteger", "nonNegativeInteger",
            "unsignedInt", "unsignedLong", "unsignedShort"}
NUMBERS = {"double", "float", "decimal"}


class Schema:
    def __init__(self, root):
        self.elements = {e.get("name"): e for e in root.findall(f"{XS}element")}
        self.complex = {e.get("name"): e for e in root.findall(f"{XS}complexType")}
        self.simple = {e.get("name"): e for e in root.findall(f"{XS}simpleType")}
        self.out = {}

    def coarse(self, name):
        """boolean, integer, number or string for a type name, following named simple types."""
        local = (name or "xs:string").split(":")[-1]
        if local == "boolean":
            return "boolean"
        if local in INTEGERS:
            return "integer"
        if local in NUMBERS:
            return "number"
        if local in self.simple:
            restriction = self.simple[local].find(f"{XS}restriction")
            if restriction is not None:
                return self.coarse(restriction.get("base"))
        return "string"

    def element(self, node, path, stack):
        if node.get("ref"):
            node = self.elements[node.get("ref")]
        entry = self.out.setdefault(path, {"attributes": {}, "children": {}, "required": [], "text": False})
        type_name = (node.get("type") or "").split(":")[-1]
        inline = node.find(f"{XS}complexType")
        if inline is not None:
            self.complex_type(inline, path, entry, stack)
        elif type_name in self.complex:
            if type_name in stack:
                return
            self.complex_type(self.complex[type_name], path, entry, stack + [type_name])
        else:
            entry["text"] = True

    def complex_type(self, node, path, entry, stack):
        if node.get("mixed") == "true":
            entry["text"] = True
        for child in node:
            tag = child.tag.replace(XS, "")
            if tag == "attribute":
                entry["attributes"][child.get("name")] = self.coarse(child.get("type"))
                if child.get("use") == "required" and child.get("name") not in entry["required"]:
                    entry["required"].append(child.get("name"))
            elif tag in ("sequence", "all", "choice"):
                self.group(child, path, entry, stack, repeats=self.unbounded(child))
            elif tag in ("complexContent", "simpleContent"):
                if tag == "simpleContent":
                    entry["text"] = True
                for extension in child:
                    base = (extension.get("base") or "").split(":")[-1]
                    if base in self.complex and base not in stack:
                        self.complex_type(self.complex[base], path, entry, stack + [base])
                    self.complex_type(extension, path, entry, stack)

    @staticmethod
    def unbounded(node):
        limit = node.get("maxOccurs", "1")
        return limit == "unbounded" or int(limit) > 1

    def group(self, node, path, entry, stack, repeats):
        for child in node:
            tag = child.tag.replace(XS, "")
            if tag == "element":
                name = child.get("ref") or child.get("name")
                entry["children"][name] = bool(repeats or self.unbounded(child))
                self.element(child, f"{path}/{name}", stack)
            elif tag in ("sequence", "all", "choice"):
                self.group(child, path, entry, stack, repeats or self.unbounded(child))


def java_property(attribute):
    """The property name xjc gives an XML attribute.

    xjc starts a new word at punctuation, at a change of case and at each
    change between letters and digits, then capitalizes every word:
    cot-type -> CotType, _name -> Name, v1enabled -> V1Enabled. Checked
    against the classes a 5.7-RELEASE-14 build generates: the rule gives the
    real getter for all 434 attributes there.
    """
    words = re.findall(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+|[0-9]+", attribute)
    return "".join(w[0].upper() + w[1:] for w in words)


def called_getters(source):
    """Every getX()/isX() the server's own code calls. Tests and build output are not the server."""
    called = set()
    for path in source.rglob("*"):
        if path.suffix not in (".java", ".kt", ".groovy") or not path.is_file():
            continue
        parts = set(path.relative_to(source).parts)
        if parts & {"build", "node_modules", "test", "testing"}:
            continue
        called.update(re.findall(r"\.(?:get|is)([A-Z]\w*)\(", path.read_text(encoding="utf-8", errors="ignore")))
    return called


def build(xsd=XSD, source=SOURCE):
    schema = Schema(ET.parse(xsd).getroot())
    configuration = schema.elements["Configuration"]
    top = configuration.find(f"{XS}complexType/{XS}all")
    sections = []
    for child in top:
        name = child.get("ref") or child.get("name")
        sections.append(name)
        schema.element(child, name, [])
    # The schema says what the loader accepts. The model's classes are
    # generated from it, so a setting is used only if server code calls its
    # getter. An attribute whose getter is called nowhere is loaded and then
    # never read. The match is by name across the whole source, so this can
    # miss an unread attribute that shares its name with a read one; it does
    # not flag one that is read.
    called = called_getters(source)
    for entry in schema.out.values():
        entry["unread"] = sorted(a for a in entry["attributes"] if java_property(a) not in called)
    return {"sections": sections, "elements": dict(sorted(schema.out.items()))}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--xsd", type=Path, default=XSD, help="CoreConfig.xsd to read (default: the submodule's)")
    parser.add_argument("--source", type=Path, default=SOURCE, help="TAK Server source tree to scan for getter calls")
    args = parser.parse_args()
    text = json.dumps(build(args.xsd, args.source), indent=1, sort_keys=True) + "\n"
    if args.check:
        if not OUT.is_file() or OUT.read_text(encoding="utf-8") != text:
            sys.exit(f"{OUT.relative_to(ROOT)} is not what CoreConfig.xsd gives; run {Path(__file__).name}")
        return
    OUT.write_text(text, encoding="utf-8")
    data = json.loads(text)
    attributes = sum(len(e["attributes"]) for e in data["elements"].values())
    unread = sum(len(e["unread"]) for e in data["elements"].values())
    print(f"{len(data['sections'])} sections, {len(data['elements'])} element paths, {attributes} attributes, "
          f"{unread} of them never read by the server")


if __name__ == "__main__":
    main()
