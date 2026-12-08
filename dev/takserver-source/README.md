# TAK Server public-source image

The local build uses TAK Product Center's public [TAK Server 5.6-RELEASE-35 tag](https://github.com/TAK-Product-Center/Server/releases/tag/5.6-RELEASE-35) at commit `a116b5e4193f8edf4482cf24f8be28e996ffd9a5`. The upstream Gradle task assembles the deployable files from source. The image build uses a digest-pinned Eclipse Temurin base. The recipe downloads build dependencies and does not claim bit-for-bit reproducibility.

Run `./dev/takserver-source/build.sh` with Docker, Git, and unzip available to build the local image and check the chart's startup script, migration JAR, and log directory under UID 1001 and GID 0. The build skips the upstream test task because this run exercises the packaging path. It retains the source and Gradle output in the printed temporary directory for diagnosis.

Set the upstream chart's image repository to `takserver-source` and tag to `5.6-RELEASE-35-chart` so its deployment and migration container select this image. A disposable Docker PostGIS fixture previously applied all 93 migrations with the source image and parsed chart configuration. Flyway warned that the fixture's PostgreSQL 18.7 exceeds the tested PostgreSQL 15 version. UDS Core readiness and client authentication remain to be verified.

The source release carries its own [license and notices](https://github.com/TAK-Product-Center/Server/tree/5.6-RELEASE-35). The final image includes the Java base and additional distribution packages. Record the terms and notices for those inputs before publishing so the image's distribution review covers the complete artifact.
