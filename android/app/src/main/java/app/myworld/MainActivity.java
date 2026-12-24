package app.myworld;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Locale;

public class MainActivity extends Activity {
  private WebView web;
  private TextToSpeech tts;
  private boolean ttsReady = false;
  private float pitch = 0.85f;
  private String voiceName = null;
  private SpeechRecognizer rec;
  private WebViewAssetLoader loader;
  private Updater updater;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web = new WebView(this);
    setContentView(web);
    hideBars();
    updater = new Updater(this, () -> js("window.__updateReady&&window.__updateReady()"));
    loader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        WebResourceResponse u = updater.page(r.getUrl());
        return u != null ? u : loader.shouldInterceptRequest(r.getUrl());
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if ("appassets.androidplatform.net".equals(u.getHost())) return false;
        return true; // never leave the app (no links out to YouTube or other sites)
      }
    });
    web.addJavascriptInterface(new Bridge(), "Native");
    tts = new TextToSpeech(this, st -> {
      if (st == TextToSpeech.SUCCESS) {
        tts.setLanguage(new Locale("he", "IL"));
        tts.setPitch(pitch);
        if (voiceName != null) applyVoice();
        ttsReady = true;
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
          @Override public void onStart(String id) {}
          @Override public void onDone(String id) { js("window.__nativeSpoke&&window.__nativeSpoke(" + JSONObject.quote(id) + ")"); }
          @Override public void onError(String id) { onDone(id); }
        });
      }
    });
    web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
  }

  private void hideBars() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getInsetsController();
      if (c != null) {
        c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      }
    } else {
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }
  }

  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }
  @Override public void onBackPressed() { js("window.__nativeBack&&window.__nativeBack()"); }
  @Override protected void onResume() { super.onResume(); updater.check(); }
  @Override protected void onPause() { super.onPause(); if (tts != null) tts.stop(); }
  @Override protected void onDestroy() { if (tts != null) tts.shutdown(); if (rec != null) rec.destroy(); super.onDestroy(); }

  private void applyVoice() {
    try { for (android.speech.tts.Voice v : tts.getVoices()) if (v.getName().equals(voiceName)) { tts.setVoice(v); break; } } catch (Exception e) {}
  }

  private void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }

  private void startListening() {
    if (rec != null) { rec.destroy(); rec = null; }
    if (!SpeechRecognizer.isRecognitionAvailable(this)) { js("window.__nativeHeard&&window.__nativeHeard(null)"); return; }
    rec = SpeechRecognizer.createSpeechRecognizer(this);
    rec.setRecognitionListener(new RecognitionListener() {
      public void onReadyForSpeech(Bundle p) {}
      public void onBeginningOfSpeech() {}
      public void onRmsChanged(float v) {}
      public void onBufferReceived(byte[] buf) {}
      public void onEndOfSpeech() {}
      public void onError(int e) { js("window.__nativeHeard&&window.__nativeHeard([])"); }
      public void onResults(Bundle r) {
        ArrayList<String> l = r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        JSONArray a = new JSONArray(); if (l != null) for (String x : l) a.put(x);
        js("window.__nativeHeard&&window.__nativeHeard(" + a.toString() + ")");
      }
      public void onPartialResults(Bundle r) {}
      public void onEvent(int t, Bundle p) {}
    });
    Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "he-IL");
    i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
    i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
    rec.startListening(i);
  }

  @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) {
    if (code == 7) {
      if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) startListening();
      else js("window.__nativeHeard&&window.__nativeHeard(null)");
    }
  }

  class Bridge {
    @JavascriptInterface public void pageOk() { updater.confirmed(); }
    @JavascriptInterface public boolean ttsOk() { return ttsReady; }
    @JavascriptInterface public void speak(String text, float rate, String id) {
      if (!ttsReady) { js("window.__nativeSpoke&&window.__nativeSpoke(" + JSONObject.quote(id) + ")"); return; }
      tts.setSpeechRate(rate);
      tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
    }
    @JavascriptInterface public String voices() {
      JSONArray a = new JSONArray();
      try { if (ttsReady) for (android.speech.tts.Voice v : tts.getVoices()) { String l = v.getLocale().getLanguage(); if (("he".equals(l) || "iw".equals(l))) a.put(v.getName()); } } catch (Exception e) {}
      return a.toString();
    }
    @JavascriptInterface public void setVoice(String name) { voiceName = name; if (ttsReady) applyVoice(); }
    @JavascriptInterface public void setPitch(float p) { pitch = p; if (ttsReady) tts.setPitch(p); }
    @JavascriptInterface public void stopSpeak() { if (tts != null) tts.stop(); }
    @JavascriptInterface public boolean micAvailable() { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this); }
    @JavascriptInterface public void listen() {
      runOnUiThread(() -> {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 7);
        else startListening();
      });
    }
    @JavascriptInterface public void stopListen() { runOnUiThread(() -> { if (rec != null) rec.stopListening(); }); }
    @JavascriptInterface public void exitApp() { runOnUiThread(() -> finish()); }
  }
}
