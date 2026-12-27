package io.github.lihui88a11y.fogbound;

import android.app.Activity;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

/** Hosts a bundled game on a private HTTPS origin without any app permissions. */
public final class GameActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView game;

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        if (path.endsWith(".ogg")) return "audio/ogg";
        if (path.endsWith(".wav")) return "audio/wav";
        if (path.endsWith(".json") || path.endsWith(".webmanifest")) return "application/json";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    private static final class LocalAssets extends WebViewClient {
        private final AssetManager content;
        LocalAssets(AssetManager assets) { content = assets; }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            // All gameplay takes place in a single document.
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            if ("GET".equals(request.getMethod()) && HOST.equals(uri.getAuthority())
                    && "https".equals(uri.getScheme()) && path != null && path.startsWith("/")
                    && !path.contains("..") && !path.contains("\\") && !path.startsWith("//")) {
                try {
                    InputStream stream = content.open(path.substring(1), AssetManager.ACCESS_STREAMING);
                    String type = mime(path);
                    return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                            200, "OK", Collections.singletonMap("Cache-Control", "no-store"), stream);
                } catch (IOException ignored) {
                    // Missing bundle entries must never fall back to a network request.
                }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.emptyMap(), null);
        }
    }

    @Override protected void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(6, 22, 34));
        WebSettings settings = game.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        game.setWebViewClient(new LocalAssets(getAssets()));
        game.setWebChromeClient(new WebChromeClient());
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View view) { return true; }
        });
        setContentView(game);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        enterImmersive();
        game.loadUrl("https://" + HOST + "/index.html");
    }

    @SuppressWarnings("deprecation")
    private void enterImmersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) enterImmersive();
    }

    @Override protected void onPause() {
        game.evaluateJavascript("window.fogPause?.()", null);
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.onResume();
        enterImmersive();
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        game.evaluateJavascript("typeof window.fogBack === 'function' && (window.fogBack?.() !== false)",
                new ValueCallback<String>() {
                    @Override public void onReceiveValue(String handled) {
                        if (!"true".equals(handled)) finish();
                    }
                });
    }

    @Override protected void onDestroy() {
        setContentView(new View(this));
        game.destroy();
        super.onDestroy();
    }
}
