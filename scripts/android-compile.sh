#!/bin/sh
# Compile the Android app on buildhost: devbox has too little RAM for Gradle and no SDK.
# Everything on the remote side runs at the lowest CPU and IO priority (buildhost is a shared desktop).
#
# Usage: scripts/android-compile.sh [gradle-task]     default: assembleRelease
# Env:   ANDROID_BUILD_HOST (default buildhost), ANDROID_BUILD_DIR (default .cache/evilalarm-android-build)
#        ANDROID_ABIS (default arm64-v8a; use "arm64-v8a,x86_64" for emulators)
# Output: dist-android/evilalarm-<task>.apk and the Gradle log in dist-android/gradle.log
set -eu
HOST=${ANDROID_BUILD_HOST:-buildhost}
DEST=${ANDROID_BUILD_DIR:-.cache/evilalarm-android-build}
TASK=${1:-assembleRelease}
ABIS=${ANDROID_ABIS:-arm64-v8a}
LOW="nice -n 19 ionice -c 2 -n 7"
cd "$(dirname "$0")/.."
mkdir -p dist-android

echo "== syncing to $HOST:$DEST"
ssh "$HOST" "mkdir -p $DEST"
rsync -a --delete \
  --exclude node_modules --exclude /android --exclude /ios --exclude /dist --exclude '/dist-*' \
  --exclude .expo --exclude /legacy --exclude .git --exclude test-results --exclude playwright-report \
  --exclude coverage \
  ./ "$HOST:$DEST/"

echo "== installing, prebuilding and running gradle $TASK on $HOST (low priority)"
set +e
ssh "$HOST" "set -e; cd $DEST
  export ANDROID_HOME=\$HOME/Android/Sdk ANDROID_SDK_ROOT=\$HOME/Android/Sdk
  export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64 NODE_ENV=production
  $LOW npm install --no-audit --no-fund --loglevel=error
  $LOW npx expo prebuild --platform android --clean --no-install
  cd android
  $LOW ./gradlew $TASK --no-daemon --max-workers=4 -PreactNativeArchitectures=$ABIS \
    -Dorg.gradle.jvmargs='-Xmx4g -XX:MaxMetaspaceSize=1g' --console=plain" > dist-android/gradle.log 2>&1
STATUS=$?
set -e
tail -n 40 dist-android/gradle.log
if [ $STATUS -ne 0 ]; then
  echo "== FAILED (exit $STATUS). Errors:"
  grep -E "^e: |error:|FAILURE|What went wrong" -A3 dist-android/gradle.log | head -60
  exit $STATUS
fi

VARIANT=$(echo "$TASK" | sed 's/^assemble//' | tr 'A-Z' 'a-z')
if [ -n "$VARIANT" ] && [ "$VARIANT" != "$TASK" ]; then
  scp -q "$HOST:$DEST/android/app/build/outputs/apk/$VARIANT/app-$VARIANT.apk" "dist-android/evilalarm-$VARIANT.apk" \
    && echo "== APK: dist-android/evilalarm-$VARIANT.apk"
fi
