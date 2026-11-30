#!/usr/bin/env python3
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

"""Write the source archives that correspond to one release.

One gzip tar per component, made with `git archive` from the checked-out
commit, and a manifest that records each commit, tree, and checksum. The
components are this repository and the upstream submodules the release images
are built from.

Git Large File Storage (LFS) objects are not fetched. ATAK-CIV keeps its
third-party distribution files in LFS, some of which upstream describes as
proprietary, so its archive holds LFS pointer files and the manifest says so.
"""
import argparse
import configparser
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

# Submodules whose source is built into the release images. upstream/takx is
# used for tests and qualification only, so it is not part of a release.
SUBMODULES = ('upstream/takserver', 'upstream/cloudtak', 'upstream/atak-civ')
LFS_NOTE = ('Git LFS objects are not included. Files tracked by LFS appear as '
            'pointer files; fetch them from the upstream repository at this commit.')


def git(path, *arguments, binary=False):
    result = subprocess.run(['git', '-C', str(path), *arguments], check=True,
                            capture_output=True)
    return result.stdout if binary else result.stdout.decode().strip()


def submodule_urls(root):
    """Map each submodule path in .gitmodules to its URL."""
    parser = configparser.ConfigParser()
    parser.read_string((Path(root) / '.gitmodules').read_text(encoding='utf-8'))
    return {parser[section]['path']: parser[section]['url'] for section in parser.sections()}


def uses_lfs(path):
    attributes = Path(path) / '.gitattributes'
    return attributes.is_file() and 'filter=lfs' in attributes.read_text(encoding='utf-8', errors='replace')


def archive(path, name, destination):
    """Write a deterministic gzip tar of HEAD and return its facts."""
    commit = git(path, 'rev-parse', 'HEAD')
    tree = git(path, 'rev-parse', 'HEAD^{tree}')
    tar = git(path, 'archive', '--format=tar', f'--prefix={name}-{commit[:12]}/', 'HEAD', binary=True)
    # mtime=0 and no file name keep the gzip header the same on every run.
    with open(destination, 'wb') as raw, gzip.GzipFile(filename='', mode='wb', fileobj=raw, mtime=0) as packed:
        packed.write(tar)
    data = Path(destination).read_bytes()
    return {'commit': commit, 'tree': tree, 'file': Path(destination).name,
            'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data)}


def component_names():
    return ['uds-takserver'] + [path.split('/', 1)[1] for path in SUBMODULES]


def asset_names(version):
    """Every file a complete bundle has. The manifest is last: it is uploaded
    last, so a release that has it has the archives too."""
    require(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?', version), 'invalid version')
    return ([f'takserver-{version}-source-{name}.tar.gz' for name in component_names()]
            + [f'takserver-{version}-source-manifest.json'])


def build(root, output, version, repository):
    names = asset_names(version)
    root, output = Path(root), Path(output)
    output.mkdir(parents=True, exist_ok=True)
    urls = submodule_urls(root)
    components = [('uds-takserver', root, repository)]
    for path in SUBMODULES:
        require(path in urls, f'{path} is not in .gitmodules')
        require((root / path / '.git').exists(), f'{path} is not checked out')
        components.append((path.split('/', 1)[1], root / path, urls[path].removesuffix('.git')))
    entries = []
    for name, path, url in components:
        entry = {'name': name, 'source': url}
        entry.update(archive(path, name, output / f'takserver-{version}-source-{name}.tar.gz'))
        if uses_lfs(path):
            entry['note'] = LFS_NOTE
        entries.append(entry)
    manifest = {'schema': 1, 'release': 'v' + version, 'repository': repository, 'components': entries}
    target = output / names[-1]
    require([entry['file'] for entry in entries] == names[:-1], 'archive names do not match the expected set')
    target.write_text(json.dumps(manifest, indent=2, sort_keys=True) + '\n', encoding='utf-8')
    return manifest


def require(condition, message):
    if not condition:
        raise SystemExit(f'source-bundle: {message}')


def main(arguments=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--root', default='.')
    parser.add_argument('--output')
    parser.add_argument('--print-assets', action='store_true',
                        help='print the file names of a complete bundle, manifest last, and stop')
    parser.add_argument('--version', required=True, help='release version without the leading v')
    parser.add_argument('--repository', default='https://github.com/jonathanagustin/uds-takserver')
    options = parser.parse_args(arguments)
    if options.print_assets:
        print('\n'.join(asset_names(options.version)))
        return 0
    require(options.output, '--output is required')
    manifest = build(options.root, options.output, options.version, options.repository)
    for entry in manifest['components']:
        print(f"{entry['file']}  {entry['commit'][:12]}  {entry['bytes']} bytes")
    return 0


if __name__ == '__main__':
    sys.exit(main())
