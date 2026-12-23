#!/usr/bin/env bash
# Installs the APK, opens it, and fails if it crashes, stays blank, or loses its data on restart.
set -euo pipefail
APP=io.github.ari1re.fitnesscounter
mkdir -p smoke
screen() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true; adb exec-out cat /sdcard/ui.xml > smoke/ui.xml || true; }
# Why Android says the app last stopped, and any crash it recorded.
why() { echo "Exit reasons:"; adb shell dumpsys activity exit-info $APP | grep -E "timestamp=|reason=|description=|importance=" | head -24
  echo "Crashes:"; adb logcat -b crash -d | tail -60; echo "Events:"; adb logcat -b events -d | grep -E "am_(crash|kill|proc_died|anr|proc_start|low_memory)|wm_(finish|destroy|task_removed)" | grep -E "$APP|low_memory" | tail -25; }
wait_for() { for _ in $(seq 20); do screen; grep -qF "$1" smoke/ui.xml && return 0; sleep 3; done
  echo "Never saw: $1"; adb exec-out screencap -p > smoke/failed.png; 
  why; echo "On screen:"; grep -oE '(text|content-desc|package)="[^"]+"' smoke/ui.xml | sort | uniq -c | head -40
  adb shell dumpsys activity activities | grep -E "ResumedActivity" | head -3
  adb logcat -d | grep -iE "Capacitor|chromium|FATAL|E AndroidRuntime|ANR in|fitnesscounter" | grep -v "uiautomator\|nativeloader" | cut -c1-300 | tail -90; exit 1; }
tap() { screen; local b; b=$(python3 - "$1" <<'P'
import re,sys
for n in re.findall(r'<node [^>]*>', open('smoke/ui.xml', encoding='utf8').read()):
    if re.search(r'(text|content-desc)="[^"]*' + re.escape(sys.argv[1]), n):
        x,y,X,Y = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())
        if X > x and Y - y > 30 and Y < 2050: print((x+X)//2, (y+Y)//2); break
P
); [ -n "$b" ] || return 1; adb shell input tap $b; sleep 1; }

adb shell settings put global hide_error_dialogs 1
adb install -r "$1"
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
wait_for "calories left"
adb exec-out screencap -p > smoke/1-open.png

tap "Activity" || true
for _ in 1 2 3 4 5 6; do tap "+ 8 oz" && break; adb shell input swipe 500 1700 500 1100 400; sleep 1; done
sleep 2
adb shell am force-stop $APP
adb shell am start -W -n $APP/.MainActivity
wait_for "calories left"
tap "Activity" || true # its own tab since 0.2; older releases show water on the first screen
wait_for "8 fl oz"
adb exec-out screencap -p > smoke/2-after-restart.png
adb shell input tap 540 2200; sleep 6
adb exec-out screencap -p > smoke/3-scan.png
if adb logcat -d | grep -E "FATAL EXCEPTION" -A12 | grep -q "$APP"; then adb logcat -d | grep -E "FATAL EXCEPTION" -A25; exit 1; fi

echo "--- ten cold starts"
for i in $(seq 10); do
  adb shell am force-stop $APP; adb shell am start -W -n $APP/.MainActivity >/dev/null; sleep 7
  adb shell pidof $APP >/dev/null && adb shell dumpsys activity activities | grep -m1 "topResumedActivity" | grep -q $APP || { echo "Start $i did not stay open"; why; exit 1; }
done
echo "Ten starts stayed open"

echo "--- update test"
build() { adb shell dumpsys package $APP | grep -oE "versionCode=[0-9]+" | head -1 | cut -d= -f2; }
adb uninstall $APP >/dev/null
adb install "$2"
adb shell appops set $APP REQUEST_INSTALL_PACKAGES allow
adb shell am start -W -n $APP/.MainActivity
wait_for "calories left"
tap "Activity" || true
for _ in 1 2 3 4 5 6; do tap "+ 8 oz" && break; adb shell input swipe 500 1700 500 1100 400; sleep 1; done
sleep 2
adb shell am force-stop $APP # reopen so the page is at the top
adb shell am start -W -n $APP/.MainActivity
for _ in $(seq 30); do screen; grep -qE "Update ready|Update available" smoke/ui.xml && break; sleep 2; done
adb exec-out screencap -p > smoke/4-update.png
adb shell pidof $APP >/dev/null || { echo "The app closed before the update"; why; exit 1; }
pressed=; for _ in $(seq 20); do if tap "Install now" || tap "Download and install"; then pressed=1; break; fi; sleep 2; done
[ -n "$pressed" ] || wait_for "Install now button"
for _ in $(seq 40); do
  [ "$(build)" -gt 1 ] && break
  screen; adb exec-out screencap -p > smoke/5-confirm.png
  xy=$(python3 -c '
import re
for n in re.findall(r"<node [^>]*>", open("smoke/ui.xml", encoding="utf8").read()):
    if re.search(r"text=\"(Update|Install|UPDATE|INSTALL)\"", n) and "clickable=\"true\"" in n:
        x,y,X,Y = map(int, re.search(r"bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", n).groups()); print((x+X)//2, (y+Y)//2); break')
  [ -n "$xy" ] && adb shell input tap $xy
  sleep 3
done
echo "Updated from build 1 to build $(build)"
[ "$(build)" -gt 1 ] || { adb logcat -d -t 600 | grep -iE "$APP|PackageInstaller|Capacitor" | tail -60; exit 1; }
sleep 3
adb shell am start -W -n $APP/.MainActivity
wait_for "calories left"
tap "Activity" || true # its own tab since 0.2; older releases show water on the first screen
wait_for "8 fl oz"
adb exec-out screencap -p > smoke/6-updated.png

echo "--- quiet update test"
adb uninstall $APP >/dev/null
adb install "$2"
sleep 35 # Android allows one silent update per 30 seconds
adb shell appops set $APP REQUEST_INSTALL_PACKAGES allow
adb shell am start -W -n $APP/.MainActivity
wait_for "installs by itself"
adb shell input keyevent KEYCODE_HOME
for _ in $(seq 20); do [ "$(build)" -gt 1 ] && break; sleep 2; done
echo "Quietly updated from build 1 to build $(build)"
[ "$(build)" -gt 1 ] || { adb logcat -d | grep -iE "$APP|PackageInstaller|Capacitor" | cut -c1-300 | tail -60; exit 1; }
adb shell am start -W -n $APP/.MainActivity
wait_for "calories left"
if adb logcat -d | grep -E "FATAL EXCEPTION" -A12 | grep -q "$APP"; then adb logcat -d | grep -E "FATAL EXCEPTION" -A25; exit 1; fi
echo "Smoke test passed"
