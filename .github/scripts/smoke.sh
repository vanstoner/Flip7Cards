#!/usr/bin/env bash
# Install the APK on the running emulator or device and prove the first screen renders.
# smoke.sh <apk> <application id>
set -uo pipefail
APK="$1"; ID="$2"; OUT="${SMOKE_OUT:-smoke-out}"; mkdir -p "$OUT"
fail() {
  adb exec-out screencap -p > "$OUT/screen.png"
  adb logcat -d -t 400 > "$OUT/logcat.txt"
  grep -E 'FATAL|AndroidRuntime|ReactNativeJS' "$OUT/logcat.txt" | tail -20
  echo "WHY THIS JOB FAILED: $1"; exit 1
}
adb install -r "$APK" || fail "the APK did not install"
adb logcat -c
adb shell monkey --pct-syskeys 0 -p "$ID" -c android.intent.category.LAUNCHER 1 > /dev/null || fail "$ID has no launcher activity"
for _ in $(seq 1 30); do
  sleep 2
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  adb exec-out cat /sdcard/ui.xml > "$OUT/ui.xml" 2>/dev/null
  if grep -q 'text="Flip7Cards"' "$OUT/ui.xml"; then
    sleep 2
    [ -n "$(adb shell pidof "$ID")" ] || fail "the app rendered and then died"
    adb exec-out screencap -p > "$OUT/screen.png"
    echo "the first screen rendered"; exit 0
  fi
done
fail "the first screen did not show 'Flip7Cards' within a minute"
