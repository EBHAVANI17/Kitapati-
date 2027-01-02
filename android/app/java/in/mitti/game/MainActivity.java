package in.mitti.game;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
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
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONObject;

/** Shows the game full screen. Every file comes from the app itself; only the optional online village uses the internet. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private Speech speech;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        web = new WebView(this);
        web.setBackgroundColor(0xfffbf3e3);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new App(), "MittiApp");
        speech = new Speech();
        web.addJavascriptInterface(speech, "MittiSpeech");
        web.setWebViewClient(new Files());
        web.setWebChromeClient(new Microphone());
        setContentView(web);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 33) BackGesture.listen(this);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    /** The game fills the screen; a swipe from the edge shows the phone's own bars for a moment. */
    @SuppressWarnings("deprecation") private void hideBars() {
        View all = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = all.getWindowInsetsController();
            if (bars != null) { bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); bars.hide(WindowInsets.Type.systemBars()); }
        } else all.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override protected void onPause() { speech.quiet(); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { speech.close(); web.destroy(); super.onDestroy(); }

    /** Android 13 and later: apps made for Android 16 no longer receive onBackPressed. */
    private static class BackGesture implements OnBackInvokedCallback {
        private final MainActivity game;
        private BackGesture(MainActivity game) { this.game = game; }
        static void listen(MainActivity game) { game.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, new BackGesture(game)); }
        @Override public void onBackInvoked() { game.back(); }
    }

    @Override public void onBackPressed() { back(); }

    /** Back opens the pause menu, closes a menu, and leaves the game only from the title. */
    private void back() {
        web.evaluateJavascript("!!(window.mittiBack && window.mittiBack())", new Back());
    }

    private class Back implements ValueCallback<String> {
        @Override public void onReceiveValue(String used) { if (!"true".equals(used)) finish(); }
    }

    private PermissionRequest asking;

    /** Lets the game itself, and nothing else, use the microphone after the player agrees. */
    private class Microphone extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest r) {
            String[] want = r.getResources();
            if (!HOST.equals(r.getOrigin().getHost()) || want.length != 1 || !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(want[0])) { r.deny(); return; }
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { r.grant(want); return; }
            if (asking != null) asking.deny();
            asking = r;
            requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, 1);
        }
        @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (asking == r) asking = null; }
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code == 2) { if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) speech.start(); else speech.tell("mittiHeard", "denied", ""); return; }
        if (asking == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) asking.grant(asking.getResources()); else asking.deny();
        asking = null;
    }

    /** The talking friend's ears and voice: the phone's own speech services. The page calls these on another thread. */
    private class Speech extends UtteranceProgressListener implements RecognitionListener, TextToSpeech.OnInitListener {
        private SpeechRecognizer ears;
        private TextToSpeech voice;
        private boolean ready;
        private String hearing = "en-IN", text, language;
        private int turn;

        @JavascriptInterface public boolean canListen() { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this); }
        @JavascriptInterface public void listen(final String lang) {
            runOnUiThread(new Runnable() { @Override public void run() {
                hearing = lang;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) start(); else requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, 2);
            } });
        }
        @JavascriptInterface public void stop() { runOnUiThread(new Runnable() { @Override public void run() { if (ears != null) ears.stopListening(); } }); }
        @JavascriptInterface public void speak(final String words, final String lang) {
            runOnUiThread(new Runnable() { @Override public void run() {
                text = words; language = lang;
                if (voice == null) voice = new TextToSpeech(MainActivity.this, Speech.this); else if (ready) say();
            } });
        }
        @JavascriptInterface public void hush() { runOnUiThread(new Runnable() { @Override public void run() { text = null; turn++; if (voice != null && ready) voice.stop(); } }); }

        void start() {
            if (!canListen()) { tell("mittiHeard", "unavailable", ""); return; }
            if (ears != null) ears.destroy();
            ears = SpeechRecognizer.createSpeechRecognizer(MainActivity.this);
            ears.setRecognitionListener(this);
            ears.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, hearing).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1).putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName()));
        }
        private void say() {
            if (text == null) return;
            if (voice.setLanguage(Locale.forLanguageTag(language)) < TextToSpeech.LANG_AVAILABLE) { text = null; tell("mittiSpoke", "none", ""); return; }
            voice.setPitch(1.25f); voice.setSpeechRate(.95f);
            if (voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, String.valueOf(++turn)) != TextToSpeech.SUCCESS) tell("mittiSpoke", "none", "");
            text = null;
        }
        void quiet() { if (ears != null) ears.cancel(); if (voice != null && ready) voice.stop(); }
        void close() { if (ears != null) ears.destroy(); if (voice != null) voice.shutdown(); }
        void tell(String to, String kind, String words) { web.evaluateJavascript("window." + to + "&&window." + to + "(" + JSONObject.quote(kind) + "," + JSONObject.quote(words) + ")", null); }
        private void heard(String kind, Bundle b) {
            ArrayList<String> all = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            boolean some = all != null && !all.isEmpty() && all.get(0).length() > 0;
            if (some) tell("mittiHeard", kind, all.get(0)); else if ("final".equals(kind)) tell("mittiHeard", "silence", "");
        }

        @Override public void onInit(int status) {
            ready = status == TextToSpeech.SUCCESS;
            if (!ready) { voice.shutdown(); voice = null; tell("mittiSpoke", "none", ""); return; }
            voice.setOnUtteranceProgressListener(this); say();
        }
        private void spoke(final String id, final String kind) { runOnUiThread(new Runnable() { @Override public void run() { if (id.equals(String.valueOf(turn))) tell("mittiSpoke", kind, ""); } }); }
        @Override public void onStart(String id) { spoke(id, "start"); }
        @Override public void onDone(String id) { spoke(id, "done"); }
        @Override public void onError(String id) { spoke(id, "none"); }

        @Override public void onPartialResults(Bundle b) { heard("partial", b); }
        @Override public void onResults(Bundle b) { heard("final", b); }
        @Override public void onError(int e) { tell("mittiHeard", e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "denied" : e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "silence" : "unavailable", ""); }
        @Override public void onReadyForSpeech(Bundle b) { }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float db) { }
        @Override public void onBufferReceived(byte[] b) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int type, Bundle b) { }
    }

    private static class App {
        @JavascriptInterface public String version() { return "5.0"; }
    }

    private class Files extends WebViewClient {
        private final Map<String, String> types = new HashMap<String, String>();
        Files() {
            String[] t = {"html", "text/html", "js", "text/javascript", "css", "text/css", "webp", "image/webp", "png", "image/png", "woff2", "font/woff2", "glb", "model/gltf-binary", "webmanifest", "application/manifest+json", "bin", "application/octet-stream"};
            for (int i = 0; i < t.length; i += 2) types.put(t[i], t[i + 1]);
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            String path = req.getUrl().getPath();
            if (!HOST.equals(req.getUrl().getHost())) return null; // the online village, in a build that has one
            if (path != null && !path.contains("..")) {
                String type = types.get(path.substring(path.lastIndexOf('.') + 1));
                try {
                    boolean text = type != null && (type.startsWith("text/") || type.endsWith("json"));
                    return new WebResourceResponse(type == null ? "application/octet-stream" : type, text ? "utf-8" : null, getAssets().open("web" + path));
                } catch (IOException missing) { /* answered below */ }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) { return !HOST.equals(req.getUrl().getHost()); }
    }
}
