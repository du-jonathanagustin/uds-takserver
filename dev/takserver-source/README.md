# TAK Server public-source image

The local build uses TAK Product Center's public [TAK Server 5.6-RELEASE-35 tag](https://github.com/TAK-Product-Center/Server/releases/tag/5.6-RELEASE-35) at commit `a116b5e4193f8edf4482cf24f8be28e996ffd9a5`. The upstream Gradle task assembles the deployable files from source. The recipe verifies the Gradle 8.10.2 distribution checksum and uses a digest-pinned Eclipse Temurin base. [Gradle, Release Checksums, version 8.10.2](https://gradle.org/release-checksums/#v8.10.2). The recipe downloads build dependencies and does not claim bit-for-bit reproducibility.

Run `./dev/takserver-source/build.sh` with Docker, Git, OpenSSL, and unzip available to build the local image and check the chart's startup script, migration JAR, and log directory under UID 1001 and GID 0. The build skips the upstream test task because this run exercises the packaging path. It retains the source and Gradle output in the printed temporary directory for diagnosis.

Set the upstream chart's image repository to `takserver-source` and tag to `5.6-RELEASE-35-chart` so its deployment and migration container select this image. A disposable Docker PostGIS fixture previously applied all 93 migrations with the source image and parsed chart configuration. Flyway warned that the fixture's PostgreSQL 18.7 exceeds the tested PostgreSQL 15 version. UDS Core readiness and client authentication remain to be verified.

## Distribution evidence

The image places the pinned TAK source license and third-party inventory in `/opt/tak/source-notices`. The source release includes the GNU GPL v3 license text and identifies third-party components and their license terms. [TAK Product Center, TAK Server license and third-party inventory at a116b5e](https://github.com/TAK-Product-Center/Server/tree/a116b5e4193f8edf4482cf24f8be28e996ffd9a5).

Temurin includes Java notices under `$JAVA_HOME/legal`. Ubuntu package copyright files are under `/usr/share/doc`. The recipe writes the build ZIP SHA-256, image ID and platform, and installed Ubuntu binary and source package versions to the retained build directory so the review can identify the exact inputs. The Ubuntu versions can change across rebuilds because APT repositories remain live.

Before publishing an image, review its recorded package versions and the corresponding source and notice obligations so the distribution accompanies the exact binary being offered. The public-source image has only been built locally.
