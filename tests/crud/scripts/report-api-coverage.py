#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Report which recorded OpenAPI operations a suite run actually called.

Run the suite with TAK_RECORD_REQUESTS=<file>, then:

    report-api-coverage.py <openapi.json> <file> [--min PERCENT] [--renames FILE]

--renames takes openapi/patches/mission-route-paths.json when the server was
built with that source patch.

A request counts for an operation when its method matches and its path matches
the operation's template, with each {parameter} standing for one path segment.
A literal segment wins over a parameter, as it does in the server's routing.
Templates of identical shape are counted together.
"""
import collections
import json
import re
import sys

METHODS = ("get", "post", "put", "delete", "patch", "head")


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    minimum = None
    renames_file = None
    if "--renames" in sys.argv:
        renames_file = sys.argv[sys.argv.index("--renames") + 1]
        args.remove(renames_file)
    if "--min" in sys.argv:
        minimum = float(sys.argv[sys.argv.index("--min") + 1])
        args.remove(sys.argv[sys.argv.index("--min") + 1])
    spec = json.load(open(args[0], encoding="utf-8"))
    if "--renames" in sys.argv:
        for rename in json.load(open(renames_file, encoding="utf-8"))["renames"]:
            operation = spec["paths"].get(rename["from"], {}).pop(rename["method"], None)
            if operation is not None:
                spec["paths"].setdefault(rename["to"], {})[rename["method"]] = operation
    operations = {}
    for path, item in spec["paths"].items():
        for method in METHODS:
            if method in item:
                operations[(method.upper(), path)] = (item[method].get("tags") or ["untagged"])[0]

    def matcher(path):
        parts = [r"[^/]+" if s.startswith("{") else re.escape(s) for s in path.split("/")]
        return re.compile("^" + "/".join(parts) + "/?$"), path.count("{")

    by_method = collections.defaultdict(list)
    for (method, path) in operations:
        by_method[method].append((path, *matcher(path)))
    for candidates in by_method.values():
        candidates.sort(key=lambda c: c[2])  # fewest parameters first

    called = set()
    unmatched = collections.Counter()
    for line in open(args[1], encoding="utf-8"):
        method, _, path = line.strip().partition(" ")
        if not path:
            continue
        # Two templates can have the same shape and differ only in what they
        # call the parameter. The server cannot tell them apart either, so a
        # request counts for every template of the first shape it matches.
        shape = None
        for template, pattern, _count in by_method.get(method, []):
            if shape is not None and pattern.pattern != shape:
                continue
            if pattern.match(path):
                called.add((method, template))
                shape = pattern.pattern
        if shape is None:
            unmatched[f"{method} {path}"] += 1

    by_tag = collections.defaultdict(lambda: [0, 0])
    for key, tag in operations.items():
        by_tag[tag][1] += 1
        by_tag[tag][0] += key in called
    print(f"{len(called)} of {len(operations)} operations called "
          f"({100 * len(called) / len(operations):.1f}%)")
    for tag, (hit, total) in sorted(by_tag.items(), key=lambda t: (t[1][0] - t[1][1], t[0])):
        print(f"  {hit:3}/{total:<3} {tag}")
    print("not called:")
    for method, path in sorted(set(operations) - called, key=lambda k: (k[1], k[0])):
        print(f"  {method:6} {path}")
    if unmatched:
        print(f"{sum(unmatched.values())} requests matched no recorded operation")
    if minimum is not None and 100 * len(called) / len(operations) < minimum:
        print(f"below the {minimum}% floor", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
