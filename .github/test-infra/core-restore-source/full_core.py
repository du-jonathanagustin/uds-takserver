#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only
"""Verify the qualified native provider and prepare a Full Core bundle."""
import argparse
import json
import os
from pathlib import Path
import re

import build

SOURCE_SHA = '2e35d2a589be2c80c34ee5bc9e4108946dfc5734'
QUALIFIED = {
    'amd64': ('46311076525', '850baccf286730bae76930db139f6ba39c054612c2b49cb8a8743b3b71d757c8'),
    'arm64': ('46311044041', '0f07786a0c368b81f6d57d070ee4f489e05b070d01addc90b65182d7b04401a9'),
}
RELEASED = (
    '  - name: core-backup-restore\n'
    '    repository: ghcr.io/defenseunicorns/packages/uds/core-backup-restore\n'
    '    ref: 1.16.0-upstream\n'
    '    keylessVerification: *core-keyless\n'
)


def prepare(provider_dir, cli, verification, bundle, output):
    arch = build.architecture()
    run_id, package_digest = QUALIFIED[arch]
    binding = {'sourceSHA': SOURCE_SHA, 'runID': run_id, 'runAttempt': '1'}
    name = f'zarf-package-core-backup-restore-{arch}-{build.VERSION}-upstream.tar.zst'
    package = build.regular(provider_dir / name, 512 * 1024**2)
    build.require(build.digest(package) == package_digest, 'package differs from qualified trial')
    verified = build.verify_provider_payload(provider_dir, cli, verification, binding)
    build.require(verified['packageSHA256'] == package_digest, 'verified package differs from qualified trial')
    definition = bundle.read_text()
    build.require(definition.count(RELEASED) == 1, 'expected one released backup and restore package')
    replacement = (
        '  - name: core-backup-restore\n'
        f'    path: {json.dumps(os.path.relpath(provider_dir.resolve(), output.parent.resolve()))}\n'
        f'    ref: {build.VERSION}-upstream\n'
        '    keylessVerification:\n'
        f'      certificateIdentityRegexp: {json.dumps("^" + re.escape(build.IDENTITY) + "$")}\n'
        f'      certificateOIDCIssuer: {json.dumps(build.ISSUER)}\n'
    )
    with output.open('x') as stream:
        stream.write(definition.replace(RELEASED, replacement))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ('provider-dir', 'cli', 'verification', 'bundle', 'output'):
        parser.add_argument(f'--{argument}', required=True, type=Path)
    prepare(**vars(parser.parse_args()))
