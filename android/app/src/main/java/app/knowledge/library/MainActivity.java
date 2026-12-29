package app.knowledge.library;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;

/** Shows the library page, which is part of the app. The page itself downloads new articles. */
public class MainActivity extends Activity {
  // A name that Android keeps for the files inside an app: it leads to no real website
  private static final String HOST = "appassets.androidplatform.net";
  private WebView web;
  private Voice voice;
  private SharedPreferences kept;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    kept = getSharedPreferences("look", MODE_PRIVATE);
    web = new WebView(this);
    paint(kept.getInt("ground", getColor(R.color.ground)), kept.getBoolean("light", true));
    voice = new Voice(this, (kind, value) -> runOnUiThread(() -> js("KL.heard('" + kind + "'," + value + ")")));
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.setVerticalScrollBarEnabled(false);
    web.addJavascriptInterface(new Phone(), "Phone");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        return HOST.equals(r.getUrl().getHost()) ? asset(r.getUrl().getPath()) : null;
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (HOST.equals(u.getHost())) return false;
        // A source opens in the browser, never inside the app
        if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) {
          try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* no browser */ }
        }
        return true;
      }
    });
    setContentView(web);
    if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + "/www/index.html");
  }

  private WebResourceResponse asset(String path) {
    Map<String, String> head = new HashMap<>();
    head.put("Cache-Control", "no-store");
    try {
      String name = path == null ? "" : path.substring(1);
      String type = name.endsWith(".html") ? "text/html" : name.endsWith(".js") ? "text/javascript" : name.endsWith(".json") ? "application/json" : name.endsWith(".ttf") ? "font/ttf" : "text/plain";
      return new WebResourceResponse(type, type.startsWith("font") ? null : "utf-8", 200, "OK", head, getAssets().open(name));
    } catch (IOException | IndexOutOfBoundsException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", head, new ByteArrayInputStream(new byte[0]));
    }
  }

  private void js(String code) { web.evaluateJavascript("globalThis.KL&&" + code, null); }

  // The page's color, also behind the clock and the keys at the bottom
  private void paint(int ground, boolean light) {
    web.setBackgroundColor(ground);
    getWindow().getDecorView().setBackgroundColor(ground);
    getWindow().setStatusBarColor(ground);
    getWindow().setNavigationBarColor(ground);
    getWindow().getDecorView().setSystemUiVisibility(light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
  }

  private static boolean dark(Configuration c) { return (c.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }

  /** What the page may ask of the phone. Only the app's own page is ever opened here. */
  private class Phone {
    @JavascriptInterface public boolean night() { return dark(getResources().getConfiguration()); }
    @JavascriptInterface public void look(String color, boolean light) {
      int ground = Color.parseColor(color);
      kept.edit().putInt("ground", ground).putBoolean("light", light).apply();
      runOnUiThread(() -> paint(ground, light));
    }
    // Below 0: the phone's own brightness
    @JavascriptInterface public void brightness(double v) {
      runOnUiThread(() -> { WindowManager.LayoutParams p = getWindow().getAttributes(); p.screenBrightness = v < 0 ? -1f : (float) Math.max(.02, Math.min(1, v)); getWindow().setAttributes(p); });
    }
    @JavascriptInterface public void awake(boolean on) {
      runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
    }
    @JavascriptInterface public void share(String text) {
      Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
      runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
    }
    @JavascriptInterface public void speak(String list, int from, double rate) {
      try {
        JSONArray a = new JSONArray(list);
        String[] parts = new String[a.length()];
        for (int i = 0; i < parts.length; i++) parts[i] = a.getString(i);
        runOnUiThread(() -> voice.speak(parts, from, (float) rate));
      } catch (JSONException e) { /* the page sends only lists of words */ }
    }
    @JavascriptInterface public void hush() { runOnUiThread(() -> voice.hush()); }
  }

  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); js("KL.night(" + dark(c) + ")"); }
  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
  // The page closes what is open, or goes one step back. When it has nowhere to go, the app closes
  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(globalThis.KL&&KL.back())", done -> { if (!"true".equals(done)) super.onBackPressed(); });
  }
  @Override protected void onDestroy() { voice.close(); web.destroy(); super.onDestroy(); }
}
