#!/usr/bin/env bash
# Opens the app with internet, opens an article, then opens it again with the internet off
shot() { adb exec-out screencap -p > "out/$1.png"; }
APP=app.knowledge.library
adb install -r apk/Knowledge-Library.apk | tee out/install.txt
adb logcat -c
adb shell am start -W -n $APP/.MainActivity; sleep 25; shot 1-home
adb shell input tap 540 1500; sleep 5; shot 2-article
adb shell input keyevent 4; sleep 3; shot 3-back
adb shell am force-stop $APP; adb shell svc wifi disable; adb shell svc data disable; sleep 5
adb shell am start -W -n $APP/.MainActivity; sleep 15; shot 4-offline
adb logcat -d -s chromium:V AndroidRuntime:E | tail -60 > out/log.txt
true
