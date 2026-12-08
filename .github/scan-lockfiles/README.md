# Upstream lockfiles for images the scanner cannot read

An image that is one static binary has no package database, so Grype reports nothing about it
(see `.github/scan-unscannable-repositories.txt`). For those images the strict scan can read the
`Cargo.lock` of the upstream source at the image's tag instead.

`.github/scan-lockfiles.txt` lists one entry per line: `repository version sha256 path`.

- The file is a byte-for-byte copy of the upstream lockfile at that tag. For
  `docker.io/dxflrs/garage` that is
  `https://git.deuxfleurs.fr/Deuxfleurs/garage/raw/tag/<version>/Cargo.lock`.
- The digest pins it, so the scan needs no network and a changed file is rejected.
- The version must equal the tag of the image in `zarf.yaml`. A test fails when an image is bumped
  without the lockfile of its new tag.
- A lockfile lists the crates of every feature and target, and the tag's lockfile is assumed to be the
  one the published image was built from. The result is a possible exposure, not a verdict on the
  shipped binary, and it is not compared with a baseline.
