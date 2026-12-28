#!/usr/bin/env bash
set -euo pipefail

mkdir -p captured-previews
adb install -r android/app/build/outputs/apk/release/app-release.apk
adb logcat -c
adb shell am start -W -n com.ananthan.expensetracker/.MainActivity

echo "Waiting for native widget captures..."
READY=0
for i in $(seq 1 90); do
  if adb shell run-as com.ananthan.expensetracker ls files/widget-preview/DONE >/dev/null 2>&1; then
    READY=1
    break
  fi
  if adb shell run-as com.ananthan.expensetracker ls files/widget-preview/ERROR >/dev/null 2>&1; then
    echo "=== CAPTURE ERROR ==="
    adb exec-out run-as com.ananthan.expensetracker cat files/widget-preview/ERROR
    adb logcat -d | grep -E "ReactNativeJS|WIDGET_CAPTURE|AndroidRuntime" | tail -n 100 || true
    exit 1
  fi
  sleep 1
done

if [ "$READY" -ne 1 ]; then
  echo "Timed out waiting for widget previews"
  adb logcat -d | grep -E "ReactNativeJS|WIDGET_CAPTURE|AndroidRuntime" | tail -n 120 || true
  exit 1
fi

for f in monthly-spend.png quick-log.png loans-bills.png budget-gauge.png recent-expenses.png weekly-chart.png; do
  adb exec-out run-as com.ananthan.expensetracker cat "files/widget-preview/${f}" > "captured-previews/${f}"
done

ls -lh captured-previews/
file captured-previews/*.png
