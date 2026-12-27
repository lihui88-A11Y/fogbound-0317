#!/usr/bin/env bash
# Build the game directly with Android SDK tools and a per-machine test key.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
android="$root/android"
dist="${WEB_DIST:-$root/dist}"
build="$android/build"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
tools="${BUILD_TOOLS:-$(ls -d "$sdk"/build-tools/[0-9]* 2>/dev/null | LC_ALL=C sort | tail -n 1 || true)}"
platform="${ANDROID_JAR:-$sdk/platforms/android-35/android.jar}"
[[ -f "$dist/index.html" ]] || { echo "Run npm run build first." >&2; exit 1; }
[[ -f "$platform" && -x "$tools/d8" ]] || {
  echo "Set ANDROID_HOME to an SDK with platform 35 and build-tools installed." >&2
  exit 1
}
mkdir -p "$build"
work="$(mktemp -d "$build/pack.XXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir "$work/classes"
"$tools/aapt2" compile --dir "$android/res" -o "$work/res.zip"
"$tools/aapt2" link -I "$platform" --manifest "$android/AndroidManifest.xml" \
  -A "$dist" -o "$work/unsigned.apk" "$work/res.zip"
# Verify that the Android asset filters kept every game file intact.
unzip -q "$work/unsigned.apk" 'assets/*' -d "$work"
while IFS= read -r -d '' file; do
  cmp "$dist/$file" "$work/assets/$file"
done < <(cd "$dist" && find . -type f ! -path '*/.*' -print0)
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform" \
  -d "$work/classes" "$android/src/GameActivity.java"
"$tools/d8" --lib "$platform" --min-api 26 --output "$work" \
  "$work"/classes/io/github/lihui88a11y/fogbound/*.class
(cd "$work" && zip -q unsigned.apk classes.dex)
"$tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"

# Keep the key separate from source, APK and build logs.
keydir="${FOG_KEY_DIR:-$HOME/.android/fogbound-0317}"
umask 077
mkdir -p "$keydir"
if [[ ! -f "$keydir/debug.jks" ]]; then
  openssl rand -hex 24 > "$keydir/pass"
  keytool -genkeypair -keystore "$keydir/debug.jks" -storetype PKCS12 \
    -storepass:file "$keydir/pass" -keypass:file "$keydir/pass" \
    -alias fogbound -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Fogbound Test'
fi
"$tools/apksigner" sign --ks "$keydir/debug.jks" --ks-key-alias fogbound \
  --ks-pass "file:$keydir/pass" --key-pass "file:$keydir/pass" \
  --v4-signing-enabled false --out "$work/game.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$work/game.apk"
"$tools/zipalign" -c 4 "$work/game.apk"
mv "$work/game.apk" "$build/fogbound-0317.apk"
echo "$build/fogbound-0317.apk"
