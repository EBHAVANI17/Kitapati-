package in.mitti.game;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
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
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Shows the game full screen. Every file comes from the app itself; only the optional online village uses the internet. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        web = new WebView(this);
        web.setBackgroundColor(0xff2a120a);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new App(), "MittiApp");
        web.setWebViewClient(new Files());
        web.setWebChromeClient(new Microphone());
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** Back opens the pause menu, closes a menu, and leaves the game only from the title. */
    @Override public void onBackPressed() {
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
        if (asking == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) asking.grant(asking.getResources()); else asking.deny();
        asking = null;
    }

    private static class App {
        @JavascriptInterface public String version() { return "3.1"; }
    }

    private class Files extends WebViewClient {
        private final Map<String, String> types = new HashMap<String, String>();
        Files() {
            String[] t = {"html", "text/html", "js", "text/javascript", "css", "text/css", "webp", "image/webp", "png", "image/png", "woff2", "font/woff2", "glb", "model/gltf-binary", "webmanifest", "application/manifest+json", "bin", "application/octet-stream"};
            for (int i = 0; i < t.length; i += 2) types.put(t[i], t[i + 1]);
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            String path = req.getUrl().getPath();
            if (HOST.equals(req.getUrl().getHost()) && path != null && !path.contains("..")) {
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
