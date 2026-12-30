#!/bin/sh
# Build Mitti.apk without Android Studio. Needs: JDK, aapt, dx (dalvik-exchange), zipalign, apksigner,
# RES_JAR = platform android.jar that aapt can read (API 23 from apt works),
# VITE_API_URL = https address of the online village (leave empty for an offline app; add https://<app host> to the server's ALLOWED_ORIGINS),
# and ANDROID_JAR = a platform android.jar (API 35, or robolectric's android-all).
set -e; cd "$(dirname "$0")"; : "${ANDROID_JAR:?path to android.jar}"; OUT=${OUT:-$PWD/Mitti.apk}; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
(cd ../web && VITE_API_URL="${VITE_API_URL:-none}" npx vite build --outDir "$W/dist" --emptyOutDir > /dev/null); mkdir -p "$W/assets" "$W/cls"; mv "$W/dist" "$W/assets/web"; rm -f "$W"/assets/web/sw.js "$W"/assets/web/workbox-*.js
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS; javac -nowarn -source 8 -target 8 -classpath "$ANDROID_JAR" -d "$W/cls" app/java/in/mitti/game/MainActivity.java 2>&1 | grep -v "^warning\|^Note\|warnings\?$" || true
dalvik-exchange --dex --min-sdk-version=26 --output="$W/classes.dex" "$W/cls"
cp app/AndroidManifest.xml "$W/"; [ -n "$VITE_API_URL" ] || sed -i "/RECORD_AUDIO\|MODIFY_AUDIO\|hardware.microphone/d" "$W/AndroidManifest.xml"
aapt package -f -M "$W/AndroidManifest.xml" -S app/res -A "$W/assets" -I "${RES_JAR:-$ANDROID_JAR}" -0 glb -0 webp -0 woff2 -F "$W/raw.apk"
(cd "$W" && aapt add raw.apk classes.dex > /dev/null); zipalign -f -p 4 "$W/raw.apk" "$W/al.apk"
# The signing key and its password stay out of git. Losing them means the app can never be updated.
[ -f keystore.pass ] || (umask 077; head -c 24 /dev/urandom | base64 | tr -d "/+=" > keystore.pass)
[ -f mitti.keystore ] || keytool -genkeypair -keystore mitti.keystore -storepass:file keystore.pass -keypass:file keystore.pass -alias mitti -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Mitti" 2> /dev/null
apksigner sign --ks mitti.keystore --ks-pass file:keystore.pass --min-sdk-version 26 --out "$OUT" "$W/al.apk"; rm -f "$OUT.idsig"; apksigner verify --verbose "$OUT" | head -4; ls -la "$OUT"
