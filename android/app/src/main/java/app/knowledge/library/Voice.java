package app.knowledge.library;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;

/** Reads paragraphs aloud with the phone's own voice, and says which one it is at. Used on the main thread. */
class Voice {
  /** block: this paragraph begins. end: all is read. stopped: another app took the sound. fail: no voice. */
  interface Ear { void hear(String kind, int value); }

  private final Context context;
  private final Ear ear;
  private final AudioManager audio;
  private final AudioFocusRequest focus;
  private TextToSpeech tts;
  private boolean ready;
  private Runnable waiting;
  private volatile int turn; // each new start has its number: words of an older one are not reported

  Voice(Context c, Ear e) {
    context = c.getApplicationContext();
    ear = e;
    audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
    AudioAttributes speech = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(speech).setWillPauseWhenDucked(true)
      .setOnAudioFocusChangeListener(change -> { if (change < 0) { hush(); ear.hear("stopped", 0); } }).build();
  }

  void speak(String[] parts, int from, float rate) {
    if (!ready) {
      waiting = () -> speak(parts, from, rate);
      if (tts == null) tts = new TextToSpeech(context, this::begin);
      return;
    }
    int mine = ++turn;
    tts.stop();
    audio.requestAudioFocus(focus);
    tts.setSpeechRate(rate);
    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
      @Override public void onStart(String id) { if (turn == mine) ear.hear("block", Integer.parseInt(id)); }
      @Override public void onDone(String id) { if (turn == mine && Integer.parseInt(id) == parts.length - 1) { audio.abandonAudioFocusRequest(focus); ear.hear("end", 0); } }
      @Override public void onError(String id) { if (turn == mine) { hush(); ear.hear("stopped", 0); } }
    });
    int most = TextToSpeech.getMaxSpeechInputLength() - 1;
    for (int i = Math.max(0, from); i < parts.length; i++) tts.speak(parts[i].length() > most ? parts[i].substring(0, most) : parts[i], TextToSpeech.QUEUE_ADD, null, String.valueOf(i));
  }

  private void begin(int status) {
    boolean ok = status == TextToSpeech.SUCCESS;
    if (ok) {
      ok = false;
      for (Locale l : new Locale[] { new Locale("en", "IN"), Locale.UK, Locale.US, Locale.ENGLISH }) if (tts.setLanguage(l) >= 0) { ok = true; break; }
    }
    Runnable next = waiting;
    waiting = null;
    if (!ok) { if (tts != null) tts.shutdown(); tts = null; ear.hear("fail", 0); return; }
    ready = true;
    if (next != null) next.run();
  }

  void hush() { turn++; waiting = null; if (ready) tts.stop(); audio.abandonAudioFocusRequest(focus); }
  void close() { hush(); if (tts != null) tts.shutdown(); tts = null; ready = false; }
}
