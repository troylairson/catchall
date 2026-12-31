#!/bin/sh
# Builds Learn-to-sign-TV.apk. Needs: aapt, zipalign, apksigner, dalvik-exchange, libandroid-23-java, a JDK (all in Debian/Ubuntu).
# To refresh the lessons from the web page first: node make-data.js <folder with index.html, hands.js, signs.js>
# The signing key (KEYSTORE, KEYSTORE_PASS) is not in this repo. Keep it safe: an update only installs over the old app if it is signed with the same key.
set -e
cd "$(dirname "$0")"
J=/usr/lib/android-sdk/platforms/android-23/android.jar; O=build; rm -rf $O; mkdir -p $O/c
KEYSTORE="${KEYSTORE:-tv.keystore}"; : "${KEYSTORE_PASS:?Set KEYSTORE_PASS to the signing key password}"; export KEYSTORE_PASS
[ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass:env KEYSTORE_PASS -alias tv -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Learn to sign"
javac -nowarn -source 8 -target 8 -bootclasspath $J -d $O/c src/app/learntosign/tv/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=$O/classes.dex $O/c
aapt package -f -M AndroidManifest.xml -S res -A assets -I $J -0 arsc -F $O/u.apk
(cd $O && aapt add u.apk classes.dex >/dev/null)
zipalign -f -p 4 $O/u.apk $O/a.apk
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --min-sdk-version 26 --out Learn-to-sign-TV.apk $O/a.apk
rm -rf $O Learn-to-sign-TV.apk.idsig
