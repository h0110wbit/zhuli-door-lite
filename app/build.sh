#!/bin/bash
# 住理·开门 独立版 APK 构建脚本
# 依赖：JDK 11+、Android build-tools（aapt2/d8/zipalign/apksigner）、android.jar（platform-34）
# 可通过环境变量覆盖：BT（build-tools 目录）、PLATFORM（android.jar 路径）、OUT（输出文件）
set -e

P="$(cd "$(dirname "$0")" && pwd)"
BT="${BT:-/tmp/android-14}"
PLATFORM="${PLATFORM:-/tmp/platform/android-34/android.jar}"
OUT="${OUT:-$P/../住理开门_独立版.apk}"
BUILD="$P/build"

if [ ! -x "$BT/aapt2" ]; then echo "找不到 aapt2：请设置 BT 指向 Android build-tools 目录"; exit 1; fi
if [ ! -f "$PLATFORM" ]; then echo "找不到 android.jar：请设置 PLATFORM 指向 platform-34/android.jar"; exit 1; fi

rm -rf "$BUILD" && mkdir -p "$BUILD/classes" "$BUILD/dex" "$BUILD/apk"

echo "[1/6] aapt2 编译资源"
"$BT/aapt2" compile --dir "$P/res" -o "$BUILD/res.zip"

echo "[2/6] aapt2 链接生成 base.apk"
"$BT/aapt2" link -o "$BUILD/apk/base.apk" \
  -I "$PLATFORM" \
  --manifest "$P/AndroidManifest.xml" \
  -R "$BUILD/res.zip" \
  --auto-add-overlay

echo "[3/6] javac 编译 Java"
CP="$PLATFORM"
if [ -d "$P/libs" ]; then
  for j in "$P"/libs/*.jar; do [ -f "$j" ] && CP="$CP:$j"; done
fi
javac -source 11 -target 11 -nowarn \
  -classpath "$CP" \
  -d "$BUILD/classes" \
  $(find "$P/java" -name "*.java")

echo "[4/6] d8 转 dex"
EXTRA_JARS=""
if [ -d "$P/libs" ]; then EXTRA_JARS=$(find "$P/libs" -name "*.jar" | tr '\n' ' '); fi
"$BT/d8" --release --lib "$PLATFORM" --output "$BUILD/dex" \
  $(find "$BUILD/classes" -name "*.class") $EXTRA_JARS

echo "[5/6] 打包 dex 与 assets"
cp "$BUILD/dex/classes.dex" "$BUILD/apk/classes.dex"
(cd "$BUILD/apk" && zip -q -u base.apk classes.dex)
(cd "$P" && zip -q -r "$BUILD/apk/base.apk" assets)

echo "[6/6] 对齐与签名"
"$BT/zipalign" -p -f 4 "$BUILD/apk/base.apk" "$BUILD/base_aligned.apk"
"$BT/apksigner" sign --ks "$P/signing/zhuli-lite.keystore" \
  --ks-key-alias zhuli --ks-pass pass:zhuli2026 --key-pass pass:zhuli2026 \
  --out "$OUT" "$BUILD/base_aligned.apk"
"$BT/apksigner" verify "$OUT" && echo "签名验证通过"

ls -lh "$OUT"
echo "构建完成: $OUT"
