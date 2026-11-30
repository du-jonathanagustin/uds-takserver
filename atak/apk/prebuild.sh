#!/usr/bin/env bash
# Copyright 2026 uds-takserver authors
# SPDX-License-Identifier: GPL-3.0-only

# Builds the native dependencies of ATAK-CIV for one Android ABI and publishes
# them to the local conan cache and maven local. The upstream tree carries the
# sources; the conan recipes it lacks (khronos, draco, tinygltf, cesium-native)
# live next to this script.
#
# Usage: prebuild.sh [phase ...]   (no phase = all, in order)
set -euo pipefail

SRC=${SRC:-/src/atak-civ}
RECIPES=${RECIPES:-$(cd "$(dirname "$0")" && pwd)/conan}
ABI=${ABI:-x86_64}
JOBS=${JOBS:-$(nproc)}
# v0.40.1. A tag can move, so the clone uses the commit.
CESIUM_REF=${CESIUM_REF:-f8b38abbbaa24ec2984ff663182240d06285b36c}

case "${ABI}" in
  x86_64) CARCH=x86_64 ;;
  x86) CARCH=x86 ;;
  arm64-v8a) CARCH=armv8 ;;
  armeabi-v7a) CARCH=armv7 ;;
  *) echo "unknown ABI ${ABI}" >&2; exit 2 ;;
esac
CONAN_S=(-s "arch=${CARCH}" -s os=Android -s os.api_level=21 -s compiler=gcc
  -s compiler.version=8 -s compiler.libcxx=libstdc++ -s build_type=Release)
# Set by the Dockerfile toolchain stage.
: "${ANDROID_NDK:?}"
NDK_CMAKE=(-G Ninja "-DCMAKE_TOOLCHAIN_FILE=${ANDROID_NDK}/build/cmake/android.toolchain.cmake"
  -DCMAKE_BUILD_TYPE=Release "-DANDROID_ABI=${ABI}" -DANDROID_PLATFORM=android-21)

log() { printf '=== %s %s\n' "$(date -u +%H:%M:%S)" "$*"; }

extract() {
  cd "${SRC}"
  tar xzf depends/assimp-4.0.1-mod.tar.gz -C .
  tar xzf depends/gdal-2.4.4-mod.tar.gz -C .
  tar xzf depends/libLAS-1.8.2-mod.tar.gz -C .
  tar xzf depends/LASzip-3.4.3-mod.tar.gz -C .
  tar xzf depends/tinygltf-2.4.1-mod.tar.gz -C takengine/thirdparty
}

ttp() {
  cd "${SRC}"
  # mrsid_BINBUNDLE=disabled builds GDAL without the MrSID Decode SDK. Upstream
  # supplies that SDK as a binary only (libltidsdk.so, which also contains
  # Kakadu) under a proprietary license, so this build leaves it out. ATAK
  # treats the library as optional: EngineLibrary ignores its load failure.
  make -C takthirdparty "TARGET=android-${ABI}" GDAL_USE_KDU=no \
    mrsid_BINBUNDLE=disabled \
    build_spatialite build_commoncommo build_gdal build_assimp
}

conan_profile() {
  conan profile new default --detect >/dev/null 2>&1 || true
  conan profile update settings.compiler.version=8 default
  conan config set general.revisions_enabled=1
}

ttp_pkg() {
  cd "${SRC}/takthirdparty"
  ln -sfn "builds/android-${ABI}-release" "android-${ABI}-release"
  # The AAR takes the GDAL and Assimp Java bindings from the arm64-v8a build
  # only (ci-support/gradle/artifactAssembly.gradle). Point that path at this
  # ABI's jars; no arm64 libraries are added.
  ls "builds/android-${ABI}-release/java/"*.jar
  if [[ "${ABI}" != arm64-v8a ]]; then
    mkdir -p android-arm64-v8a-release
    ln -sfn "../builds/android-${ABI}-release/java" android-arm64-v8a-release/java
  fi
  # Separate Gradle runs: the upstream publications fail Gradle's task
  # ordering check when assemble and publish share one invocation.
  (cd ci-support && conan export-pkg . "${CONAN_S[@]}" -f \
    && ./gradlew --no-daemon -q assemble \
    && ./gradlew --no-daemon -q publishTtpRuntimeAndroidPublicationToMavenLocal)
  (cd "${SRC}/takengine/thirdparty/apache-commons-lang-slim" && ./gradlew --no-daemon -q publishToMavenLocal)
}

laszip() {
  cd "${SRC}/LASzip"
  cmake -S . -B "build-android-${ABI}" "${NDK_CMAKE[@]}" -DANDROID_STL=c++_static \
    -DCMAKE_CXX_FLAGS="-fexceptions -frtti -std=c++11" -DLASZIP_BUILD_STATIC=ON
  cmake --build "build-android-${ABI}" -j"${JOBS}"
  cp -r include "build-android-${ABI}/"
  cp src/*.hpp "build-android-${ABI}/include/laszip/"
  (cd ci-support && conan export-pkg . "${CONAN_S[@]}" -f)
}

liblas() {
  cd "${SRC}/libLAS"
  cmake -S . -B "build-android-${ABI}" "${NDK_CMAKE[@]}" -DANDROID_STL=c++_static -DWITH_UTILITIES=OFF -DWITH_TESTS=OFF \
    -DCMAKE_CXX_FLAGS="-fexceptions -frtti -std=c++11"
  cmake --build "build-android-${ABI}" -j"${JOBS}"
  cp -r include "build-android-${ABI}/"
  (cd ci-support && conan export-pkg . "${CONAN_S[@]}" -f \
    && ./gradlew --no-daemon -q assemble \
    && ./gradlew --no-daemon -q publishLibLasAndroidPublicationToMavenLocal)
}

draco() {
  cd "${SRC}/draco"
  cmake -S . -B "build-android-${ABI}" "${NDK_CMAKE[@]}" -DCMAKE_POSITION_INDEPENDENT_CODE=ON
  cmake --build "build-android-${ABI}" -j"${JOBS}"
  cp "${RECIPES}/draco/conanfile.py" .
  conan export-pkg . "${CONAN_S[@]}" -f
}

headers() {
  cd "${SRC}/takengine/thirdparty/tinygltf"
  rm -rf draco-include && mkdir -p draco-include/draco
  cp -r "${SRC}/draco/src/draco/." draco-include/draco/
  cp "${SRC}/draco/build-android-${ABI}/draco/draco_features.h" draco-include/draco/
  cp "${RECIPES}/tinygltf/conanfile.py" . && conan export-pkg . -f
  (cd ../tinygltfloader && conan export-pkg . -f)
  (cd "${SRC}/khronos" && cp "${RECIPES}/khronos/conanfile.py" . && conan export-pkg . -f)
}

cesium() {
  cd "${SRC}/cesium-native"
  if [[ ! -d cesium-native ]]; then
    # clone --branch accepts a tag or a branch, not a commit.
    git init -q cesium-native
    git -C cesium-native remote add origin https://github.com/CesiumGS/cesium-native.git
    git -C cesium-native fetch -q --depth 1 origin "${CESIUM_REF}"
    git -C cesium-native checkout -q --detach FETCH_HEAD
    git -C cesium-native submodule update --init --depth 1 --recursive -q
  fi
  # stage.sh pulls the zlib-ng port from vcpkg master. Pin it to the vcpkg
  # release cesium-native itself builds against (ezvcpkg_fetch COMMIT).
  ref="$(sed -n 's/^ *COMMIT \([0-9][0-9.]*\).*/\1/p' cesium-native/CMakeLists.txt | head -n 1)"
  if [[ -z "${ref}" ]]; then
    echo "no ezvcpkg COMMIT in cesium-native/CMakeLists.txt" >&2
    exit 1
  fi
  sed -i "s#refs/heads/master#refs/tags/${ref}#g" overlay-ports/stage.sh
  WARNINGS_AS_ERRORS=OFF ANDROID_ABI="${ABI}" ./build-android.sh
  cp "${RECIPES}/cesium-native/conanfile.py" .
  conan export-pkg . "${CONAN_S[@]}" -f
}

phases=("$@")
[[ ${#phases[@]} -eq 0 ]] && phases=(extract ttp conan_profile ttp_pkg laszip liblas draco headers cesium)
for p in "${phases[@]}"; do
  log "start ${p}"
  "${p}"
  log "done ${p}"
done
