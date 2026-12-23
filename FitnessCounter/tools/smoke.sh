#!/usr/bin/env bash
# Installs the APK, opens it, and fails if it crashes, stays blank, or loses its data on restart.
set -euo pipefail
APP=io.github.ari1re.fitnesscounter
mkdir -p smoke
screen() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true; adb exec-out cat /sdcard/ui.xml > smoke/ui.xml || true; }
wait_for() { for _ in $(seq 20); do screen; grep -qF "$1" smoke/ui.xml && return 0; sleep 3; done
  echo "Never saw: $1"; adb exec-out screencap -p > smoke/failed.png; adb logcat -d -t 400 | grep -iE "$APP|capacitor|chromium|AndroidRuntime" | tail -60; exit 1; }
tap() { screen; local b; b=$(python3 - "$1" <<'P'
import re,sys
for n in re.findall(r'<node [^>]*>', open('smoke/ui.xml', encoding='utf8').read()):
    if re.search(r'(text|content-desc)="[^"]*' + re.escape(sys.argv[1]), n):
        x,y,X,Y = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())
        if X > x and Y - y > 30 and Y < 2050: print((x+X)//2, (y+Y)//2); break
P
); [ -n "$b" ] || return 1; adb shell input tap $b; sleep 1; }

adb install -r "$1"
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
wait_for "calories left"
adb exec-out screencap -p > smoke/1-open.png

for _ in 1 2 3 4 5 6; do tap "+ 8 oz" && break; adb shell input swipe 500 1700 500 1100 400; sleep 1; done
sleep 2
adb shell am force-stop $APP
adb shell am start -W -n $APP/.MainActivity
wait_for "calories left"
wait_for "8 fl oz"
adb exec-out screencap -p > smoke/2-after-restart.png
adb shell input tap 540 2200; sleep 6
adb exec-out screencap -p > smoke/3-scan.png
if adb logcat -d | grep -E "FATAL EXCEPTION" -A12 | grep -q "$APP"; then adb logcat -d | grep -E "FATAL EXCEPTION" -A25; exit 1; fi
echo "Smoke test passed"
