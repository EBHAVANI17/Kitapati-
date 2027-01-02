#!/bin/sh
# Build Mitti.apk, and Mitti.aab for Google Play, without Android Studio. Needs: JDK, aapt, aapt2, dx (dalvik-exchange), zipalign, apksigner, jarsigner,
# RES_JAR = platform android.jar that aapt can read (API 23 from apt works),
# VITE_API_URL = https address of the online village (leave empty for an offline app; add https://<app host> to the server's ALLOWED_ORIGINS),
# ANDROID_JAR = a platform android.jar (API 36, or robolectric's android-all),
# and, if you like, BUNDLETOOL = bundletool-all.jar, which then checks the bundle.
set -e; cd "$(dirname "$0")"; : "${ANDROID_JAR:?path to android.jar}"; OUT=${OUT:-$PWD/Mitti.apk}; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
(cd ../web && VITE_API_URL="${VITE_API_URL:-none}" npx vite build --outDir "$W/dist" --emptyOutDir > /dev/null); mkdir -p "$W/assets" "$W/cls"; mv "$W/dist" "$W/assets/web"; rm -f "$W"/assets/web/sw.js "$W"/assets/web/workbox-*.js
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS; javac -nowarn -source 8 -target 8 -classpath "$ANDROID_JAR" -d "$W/cls" app/java/in/mitti/game/MainActivity.java 2>&1 | grep -v "^warning\|^Note\|warnings\?$" || true
dalvik-exchange --dex --min-sdk-version=26 --output="$W/classes.dex" "$W/cls"
cp app/AndroidManifest.xml "$W/"
aapt package -f -M "$W/AndroidManifest.xml" -S app/res -A "$W/assets" -I "${RES_JAR:-$ANDROID_JAR}" -0 glb -0 webp -0 woff2 -F "$W/raw.apk"
(cd "$W" && aapt add raw.apk classes.dex > /dev/null); zipalign -f -p 4 "$W/raw.apk" "$W/al.apk"
# The signing key and its password stay out of git. Losing them means the app can never be updated.
[ -f keystore.pass ] || (umask 077; head -c 24 /dev/urandom | base64 | tr -d "/+=" > keystore.pass)
[ -f mitti.keystore ] || keytool -genkeypair -keystore mitti.keystore -storepass:file keystore.pass -keypass:file keystore.pass -alias mitti -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Mitti" 2> /dev/null
apksigner sign --ks mitti.keystore --ks-pass file:keystore.pass --min-sdk-version 26 --out "$OUT" "$W/al.apk"; rm -f "$OUT.idsig"; apksigner verify --verbose "$OUT" | head -4; ls -la "$OUT"

# The bundle that Google Play asks for: the same files, laid out as one module, with the manifest and resources as protocol buffers.
B="$W/bundle"; mkdir -p "$B/base/manifest" "$B/base/dex" "$B/base/assets" "$W/x"; AAB=${AAB:-${OUT%.apk}.aab}
aapt2 compile --dir app/res -o "$W/res.zip"
aapt2 link --proto-format --auto-add-overlay -I "${RES_JAR:-$ANDROID_JAR}" --manifest "$W/AndroidManifest.xml" -R "$W/res.zip" -o "$W/proto.zip"
(cd "$W/x" && unzip -q ../proto.zip); mv "$W/x/AndroidManifest.xml" "$B/base/manifest/"; mv "$W/x/resources.pb" "$W/x/res" "$B/base/"; cp "$W/classes.dex" "$B/base/dex/"; cp -r "$W/assets/web" "$B/base/assets/"
# BundleConfig: made in the format of bundletool 1.18.1; the models, pictures and letters stay uncompressed.
python3 - "$B/BundleConfig.pb" << 'PY'
import sys
f = lambda n, b: bytes([n << 3 | 2, len(b)]) + b
open(sys.argv[1], 'wb').write(f(1, f(2, b'1.18.1')) + f(3, b''.join(f(1, g) for g in (b'**.glb', b'**.webp', b'**.woff2'))))
PY
rm -f "$AAB"; (cd "$B" && zip -qr -X -D "$W/app.aab" BundleConfig.pb base)
jarsigner -keystore mitti.keystore -storepass:file keystore.pass -sigalg SHA256withRSA -digestalg SHA-256 -signedjar "$AAB" "$W/app.aab" mitti > /dev/null; jarsigner -verify "$AAB" | head -2; ls -la "$AAB"
[ -z "$BUNDLETOOL" ] || java -jar "$BUNDLETOOL" validate --bundle="$AAB"
