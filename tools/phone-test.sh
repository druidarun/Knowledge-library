#!/usr/bin/env bash
# Opens the app with internet (new articles come), opens an article, then opens it again with the internet off
shot() { adb exec-out screencap -p > "out/$1.png"; }
APP=app.knowledge.library
adb install -r apk/Knowledge-Library.apk | tee out/install.txt
adb logcat -c
adb shell am start -W -n $APP/.MainActivity; sleep 25; shot 1-home
adb shell input tap 540 1500; sleep 5; shot 2-article
adb shell input swipe 540 1900 540 500 400; sleep 2; shot 2-pictures; adb shell input swipe 540 500 540 1900 100; sleep 1
adb shell input keyevent 4; sleep 3; shot 3-back
adb shell am force-stop $APP; adb shell svc wifi disable; adb shell svc data disable; sleep 5
# 5 starts with no internet. alive: the app is still in front after 20 s. Android's own reason stands beside each end
adb logcat -c
for n in 1 2 3 4 5; do
  adb shell am force-stop $APP; sleep 2; adb shell am start -W -n $APP/.MainActivity > /dev/null; sleep 20
  adb shell dumpsys activity activities | grep -m1 topResumedActivity | grep -q $APP && echo "start $n: alive" >> out/offline.txt || echo "start $n: CLOSED" >> out/offline.txt
  shot 5-offline-$n
done
adb logcat -d -b all | grep -E "am_proc_died|am_kill|am_crash|has died|depends on provider|FATAL|Fatal signal|Force removing" | tail -120 > out/log.txt
adb shell dumpsys activity exit-info $APP | grep -E "timestamp|reason|description" > out/exits.txt
true
