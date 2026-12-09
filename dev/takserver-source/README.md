# TAK Server public-source image

The local build uses TAK Product Center's public [TAK Server 5.6-RELEASE-35 tag](https://github.com/TAK-Product-Center/Server/releases/tag/5.6-RELEASE-35) at commit `a116b5e4193f8edf4482cf24f8be28e996ffd9a5`. The upstream Gradle task assembles the deployable files from source. The recipe verifies the Gradle 8.10.2 distribution checksum and uses a digest-pinned Eclipse Temurin base. [Gradle, Release Checksums, version 8.10.2](https://gradle.org/release-checksums/#v8.10.2). The recipe downloads build dependencies and does not claim bit-for-bit reproducibility.

Run `./dev/takserver-source/build.sh` with Docker, Git, OpenSSL, and unzip available to build the local image and check the chart's startup script, migration JAR, and log directory under UID 1001 and GID 0. The build skips the upstream test task because this run exercises the packaging path. It retains the source and Gradle output in the printed temporary directory for diagnosis. The builder aligns the UI checkout owner with Gradle so React can remove its generated directory on Linux.

Set the upstream chart's image repository to `takserver-source` and tag to `5.6-RELEASE-35-chart` so its deployment and migration container select this image. A disposable Docker PostGIS fixture previously applied all 93 migrations with the source image and parsed chart configuration. Flyway warned that the fixture's PostgreSQL 18.7 exceeds the tested PostgreSQL 15 version. The AMD64 qualification run deployed the upstream chart on UDS Core 1.18.0 with PostgreSQL 15. All 93 schema updates applied and the TAK deployment reached Ready. The test administrator registration timed out before the HTTPS client certificate check. [TAK chart qualification run 48190240793](https://github.com/uds-packages/tak-server/actions/runs/48190240793).

## Runtime flavors

The default invocation builds Upstream on Eclipse Temurin. Run `./dev/takserver-source/build.sh unicorn` with pull access to the Defense Unicorns Chainguard registry to build the same TAK source revision on a distinct Java 17 FIPS base. The command tags the result `takserver-source:5.6-RELEASE-35-unicorn` so a test can select it independently of Upstream. The chart must reference the selected tag for both the migration and server containers because they share the TAK version.

The ARM64 Unicorn image selected BCFIPS for SHA-256 and BCJSSE for TLS 1.2 with the chart’s Java options. The chart declares JKS for its stores. Supply actual JKS files for this qualification because the fixture’s PKCS#12 files with a `.jks` suffix failed to load on the Chainguard runtime. The same fixture entries opened after conversion to JKS. Live TAK TLS and approved-mode verification remain necessary for an application-level FIPS claim. [Chainguard, JDK FIPS image versions](https://images.chainguard.dev/directory/image/jdk-fips/versions).

## Distribution evidence

The image places the pinned TAK source license and third-party inventory in `/opt/tak/source-notices`. The source release includes the GNU GPL v3 license text and identifies third-party components and their license terms. [TAK Product Center, TAK Server license and third-party inventory at a116b5e](https://github.com/TAK-Product-Center/Server/tree/a116b5e4193f8edf4482cf24f8be28e996ffd9a5).

Temurin includes Java notices under `$JAVA_HOME/legal`. Ubuntu package copyright files are under `/usr/share/doc`. The recipe writes the build ZIP SHA-256, image ID and platform, and installed OS package versions to the retained build directory so the review can identify the exact inputs. APT and APK repositories remain live, so their package versions can change across rebuilds.

Before publishing an image, review its recorded package versions and the corresponding source and notice obligations so the distribution accompanies the exact binary being offered. The image has been built locally and in disposable CI. Those builds did not publish the image to a registry.
