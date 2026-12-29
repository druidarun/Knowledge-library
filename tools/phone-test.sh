#!/usr/bin/env bash
# Opens the app with internet (new articles come), reads an article, marks a word, listens, then opens the app again with the internet off
shot() { adb exec-out screencap -p > "out/$1.png"; }
tap() { adb shell input tap "$1" "$2"; sleep "${3:-2}"; }
APP=app.knowledge.library
adb install -r apk/Knowledge-Library.apk | tee out/install.txt
adb logcat -c
adb shell am start -W -n $APP/.MainActivity; sleep 25; shot 01-home
tap 540 800 4; shot 02-article
adb shell input swipe 540 1700 540 500 500; sleep 2; adb shell input swipe 540 1700 540 700 500; sleep 2; shot 03-scrolled
press() { adb shell input motionevent DOWN "$1" "$2"; sleep "$3"; }
press 420 1590 1.5; shot 04-word-held; adb shell input motionevent UP 420 1590; sleep 2; shot 04-word; tap 210 2210; shot 05-marked
adb shell input swipe 540 900 540 1400 300; sleep 2; tap 630 200 6; shot 06-listen; sleep 12; shot 06-listen-later; tap 980 2245
tap 750 200; shot 06-look; adb shell input swipe 540 2000 540 1200 300; sleep 1; shot 06-look-more; adb shell input keyevent 4; sleep 1
adb shell input keyevent 4; sleep 2; shot 07-back
adb shell cmd uimode night yes; sleep 3; shot 08-night; adb shell cmd uimode night no; sleep 2
tap 324 2200; shot 09-library; tap 540 2200; shot 10-personal; tap 140 700; shot 11-book; tap 400 1150 4; shot 12-chapter; adb shell input keyevent 4; sleep 1; adb shell input keyevent 4; sleep 1
adb shell input keyevent 4; sleep 2; adb shell input keyevent 4; sleep 2; adb shell dumpsys activity activities | grep -m1 topResumedActivity > out/after-back.txt
adb shell am force-stop $APP; adb shell svc wifi disable; adb shell svc data disable; sleep 5
# Some starts with no internet. alive: the app is still in front after 20 s. Android's own reason stands beside each end
adb logcat -d | grep -E "KnowledgeVoice|app.knowledge|AndroidRuntime|FATAL" | tail -80 > out/words.txt
adb logcat -c
for n in 1 2; do
  adb shell am force-stop $APP; sleep 2; adb shell am start -W -n $APP/.MainActivity > /dev/null; sleep 20
  adb shell dumpsys activity activities | grep -m1 topResumedActivity | grep -q $APP && echo "start $n: alive" >> out/offline.txt || echo "start $n: CLOSED" >> out/offline.txt
  shot 5-offline-$n
done
adb logcat -d -b all | grep -E "am_proc_died|am_kill|am_crash|has died|depends on provider|FATAL|Fatal signal|Force removing" | tail -120 > out/log.txt
adb shell dumpsys activity exit-info $APP | grep -E "timestamp|reason|description" > out/exits.txt
true
