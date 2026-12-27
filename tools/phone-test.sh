#!/usr/bin/env bash
# Opens the app with internet (new articles come), opens an article, then opens it again with the internet off
shot() { adb exec-out screencap -p > "out/$1.png"; }
APP=app.knowledge.library
adb install -r apk/Knowledge-Library.apk | tee out/install.txt
adb logcat -c
adb shell am start -W -n $APP/.MainActivity; sleep 25; shot 1-home
adb shell input tap 540 1500; sleep 5; shot 2-article
adb shell input keyevent 4; sleep 3; shot 3-back
adb shell am force-stop $APP; adb shell svc wifi disable; adb shell svc data disable; sleep 5
adb logcat -c
adb shell am start -W -n $APP/.MainActivity | tee out/offline-start.txt; sleep 4; shot 4-offline-early; sleep 14; shot 5-offline
adb shell dumpsys activity activities | grep -E 'ResumedActivity|Hist' | head >> out/offline-start.txt
adb logcat -d | grep -iE "$APP|chromium|AndroidRuntime|DEBUG|libc|lowmemory|am_|ActivityManager|ActivityTaskManager" | tail -150 > out/log.txt
true
