#!/bin/sh
# Compile the Android app (expo prebuild + Gradle). Builds locally when the Android SDK is installed
# here (~/Android/Sdk with platforms;android-36), otherwise on the ssh host in
# ANDROID_BUILD_HOST (which needs an SDK, JDK 17 and Node). Always at low priority.
#
# Usage: scripts/android-compile.sh [gradle-task]     default: assembleRelease
# Env:   ANDROID_BUILD_HOST  ssh host to build on instead of here
#        ANDROID_ABIS        default arm64-v8a (64-bit ARM phones); "arm64-v8a,x86_64" for emulators
#        GRADLE_XMX          default 4g; GRADLE_WORKERS default nproc locally
# Output: dist-android/<package.json name>-<variant>.apk, full log in dist-android/gradle.log
set -eu
TASK=${1:-assembleRelease}
ABIS=${ANDROID_ABIS:-arm64-v8a}
LOW="nice -n 19 ionice -c 2 -n 7"
SDK=${ANDROID_HOME:-$HOME/Android/Sdk}
cd "$(dirname "$0")/.."
NAME=$(node -p "require('./package.json').name")
mkdir -p dist-android
VARIANT=$(echo "$TASK" | sed 's/^assemble//' | tr 'A-Z' 'a-z')

report_failure() {
  echo "== FAILED (exit $1). Errors:"
  grep -E "^e: |error:|FAILURE|What went wrong" -A3 dist-android/gradle.log | head -60
  exit "$1"
}

if [ -z "${ANDROID_BUILD_HOST:-}" ] && [ -d "$SDK/platforms/android-36" ]; then
  echo "== local build in $(pwd) (gradle $TASK, ABIs $ABIS)"
  export ANDROID_HOME="$SDK" ANDROID_SDK_ROOT="$SDK" NODE_ENV=production
  # Needs a full JDK 17 (javac), not a JRE: JAVA_HOME, ~/.local/share/jdk/jdk-17 or the system one.
  for J in "${JAVA_HOME:-}" "$HOME/.local/share/jdk/jdk-17" /usr/lib/jvm/java-17-openjdk-amd64; do
    if [ -n "$J" ] && [ -x "$J/bin/javac" ]; then export JAVA_HOME="$J"; break; fi
  done
  set +e
  (
    $LOW npx expo prebuild --platform android --clean --no-install &&
    cd android &&
    $LOW ./gradlew "$TASK" --no-daemon --max-workers="${GRADLE_WORKERS:-$(nproc)}" -PreactNativeArchitectures="$ABIS" \
      -Dorg.gradle.jvmargs="-Xmx${GRADLE_XMX:-4g} -XX:MaxMetaspaceSize=1g" --console=plain
  ) > dist-android/gradle.log 2>&1
  STATUS=$?
  set -e
  tail -n 30 dist-android/gradle.log
  [ $STATUS -ne 0 ] && report_failure $STATUS
  APK="android/app/build/outputs/apk/$VARIANT/app-$VARIANT.apk"
  [ -f "$APK" ] && cp "$APK" "dist-android/$NAME-$VARIANT.apk" && echo "== APK: dist-android/$NAME-$VARIANT.apk"
  exit 0
fi

HOST=${ANDROID_BUILD_HOST:-}
if [ -z "$HOST" ]; then
  echo "== no Android SDK here (\$ANDROID_HOME/platforms/android-36) and no ANDROID_BUILD_HOST set" >&2
  exit 1
fi
DEST=${ANDROID_BUILD_DIR:-.cache/$NAME-android-build}
echo "== remote build on $HOST:$DEST (no local SDK or ANDROID_BUILD_HOST set)"
ssh "$HOST" "mkdir -p $DEST"
rsync -a --delete \
  --exclude node_modules --exclude /android --exclude /ios --exclude /dist --exclude '/dist-*' \
  --exclude .expo --exclude /legacy --exclude .git --exclude test-results --exclude playwright-report \
  --exclude coverage \
  ./ "$HOST:$DEST/"
set +e
ssh "$HOST" "set -e; cd $DEST
  export ANDROID_HOME=\$HOME/Android/Sdk ANDROID_SDK_ROOT=\$HOME/Android/Sdk
  export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64 NODE_ENV=production
  $LOW npm install --no-audit --no-fund --loglevel=error
  $LOW npx expo prebuild --platform android --clean --no-install
  cd android
  $LOW ./gradlew $TASK --no-daemon --max-workers=4 -PreactNativeArchitectures=$ABIS \
    -Dorg.gradle.jvmargs='-Xmx${GRADLE_XMX:-4g} -XX:MaxMetaspaceSize=1g' --console=plain" > dist-android/gradle.log 2>&1
STATUS=$?
set -e
tail -n 30 dist-android/gradle.log
[ $STATUS -ne 0 ] && report_failure $STATUS
scp -q "$HOST:$DEST/android/app/build/outputs/apk/$VARIANT/app-$VARIANT.apk" "dist-android/$NAME-$VARIANT.apk" \
  && echo "== APK: dist-android/$NAME-$VARIANT.apk"
