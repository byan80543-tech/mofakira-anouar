package com.anwar.anwarx;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final int REQUEST_OPEN_DOCUMENT = 4101;
    private static final int REQUEST_SAVE_DOCUMENT = 4102;
    private static final int MAX_DOCUMENT_BYTES = 12 * 1024 * 1024;
    private static final String ASSET_ORIGIN = "https://appassets.androidplatform.net";

    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private boolean pageReady = false;
    private Uri pendingOpenUri;
    private String pendingSaveJson;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(android.graphics.Color.rgb(27, 52, 72));
        getWindow().setNavigationBarColor(android.graphics.Color.rgb(244, 242, 236));

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView = new WebView(this);
        webView.setBackgroundColor(android.graphics.Color.rgb(244, 242, 236));
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(false);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        webView.getSettings().setSupportMultipleWindows(false);
        webView.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        webView.addJavascriptInterface(new AnouarXBridge(), "AnouarXBridge");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !("https".equals(request.getUrl().getScheme())\n                        && "appassets.androidplatform.net".equals(request.getUrl().getHost()));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageReady = true;
                deliverPendingOpen();
            }
        });
        setContentView(webView);
        webView.loadUrl(ASSET_ORIGIN + "/assets/index.html");

        if (state == null && Intent.ACTION_VIEW.equals(getIntent().getAction())) {
            pendingOpenUri = getIntent().getData();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (Intent.ACTION_VIEW.equals(intent.getAction())) {
            pendingOpenUri = intent.getData();
            deliverPendingOpen();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null && pageReady) {
            webView.evaluateJavascript(
                    "window.AnouarX && window.AnouarX.clearSensitiveOnBackground();", null);
        }
        super.onPause();
    }

    private void launchOpenPicker() {
        Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType("*/*");
        pick.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivityForResult(pick, REQUEST_OPEN_DOCUMENT);
        } catch (Exception error) {
            notifyPage("تعذّر فتح منتقي الملفات على هذا الجهاز.");
        }
    }

    private void launchSavePicker(String json, String preferredName) {
        if (json == null || json.getBytes(StandardCharsets.UTF_8).length > MAX_DOCUMENT_BYTES) {
            notifyPage("حجم الوثيقة يتجاوز الحد المسموح.");
            return;
        }
        try {
            JSONObject wrapper = new JSONObject(json);
            if (!"anwar-paper-document".equals(wrapper.optString("format"))
                    || wrapper.optInt("version", -1) != 1
                    || !wrapper.has("envelope")) {
                notifyPage("صيغة وثيقة AnouarX غير صالحة.");
                return;
            }
        } catch (Exception invalid) {
            notifyPage("تعذّر التحقق من ملف AnouarX قبل حفظه.");
            return;
        }

        pendingSaveJson = json;
        String fileName = preferredName == null ? "AnouarX-document" : preferredName;
        fileName = fileName.replaceAll("[^\\p{L}\\p{N}._-]", "-");
        if (fileName.length() > 70) fileName = fileName.substring(0, 70);
        if (!fileName.toLowerCase(java.util.Locale.ROOT).endsWith(".anwarx")) {
            fileName += ".anwarx";
        }

        Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        create.addCategory(Intent.CATEGORY_OPENABLE);
        create.setType("application/vnd.anwar.paper+json");
        create.putExtra(Intent.EXTRA_TITLE, fileName);
        try {
            startActivityForResult(create, REQUEST_SAVE_DOCUMENT);
        } catch (Exception error) {
            pendingSaveJson = null;
            notifyPage("تعذّر فتح نافذة حفظ الوثيقة.");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_OPEN_DOCUMENT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                pendingOpenUri = data.getData();
                deliverPendingOpen();
            }
            return;
        }
        if (requestCode == REQUEST_SAVE_DOCUMENT) {
            String json = pendingSaveJson;
            pendingSaveJson = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null || json == null) {
                notifyPage("أُلغِي حفظ الوثيقة؛ لم يُحذف أي ملف موجود.");
                return;
            }
            try (OutputStream output = getContentResolver().openOutputStream(data.getData(), "w")) {
                if (output == null) throw new IllegalStateException("No output stream");
                output.write(json.getBytes(StandardCharsets.UTF_8));
                output.flush();
                notifyPage("حُفظ ملف AnouarX محليًا بنجاح.");
                Toast.makeText(this, "تم حفظ وثيقة AnouarX", Toast.LENGTH_SHORT).show();
            } catch (Exception error) {
                notifyPage("تعذّر حفظ الملف في الموقع المختار.");
                Toast.makeText(this, "تعذّر حفظ الوثيقة", Toast.LENGTH_SHORT).show();
            }
        }
    }

    private void deliverPendingOpen() {
        if (!pageReady || pendingOpenUri == null || webView == null) return;
        Uri uri = pendingOpenUri;
        pendingOpenUri = null;
        try {
            byte[] bytes = readBounded(uri);
            String base64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
            String quoted = JSONObject.quote(base64);
            webView.evaluateJavascript(
                    "window.AnouarX && window.AnouarX.receiveImportedFile(" + quoted + ");", null);
        } catch (Exception error) {
            notifyPage("تعذّر قراءة الملف. اختر وثيقة .anwarx سليمة ثم أعد المحاولة.");
        }
    }

    private byte[] readBounded(Uri uri) throws Exception {
        if (uri == null) throw new IllegalArgumentException("Missing document URI");
        try (InputStream input = getContentResolver().openInputStream(uri);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (input == null) throw new IllegalStateException("No input stream");
            byte[] buffer = new byte[8192];
            int total = 0;
            int count;
            while ((count = input.read(buffer)) != -1) {
                total += count;
                if (total > MAX_DOCUMENT_BYTES) {
                    throw new IllegalArgumentException("Document exceeds the size limit");
                }
                output.write(buffer, 0, count);
            }
            if (total == 0) throw new IllegalArgumentException("Empty document");
            return output.toByteArray();
        }
    }

    private void notifyPage(String message) {
        if (webView == null || !pageReady) return;
        String quoted = JSONObject.quote(message);
        webView.post(() -> webView.evaluateJavascript(
                "window.AnouarX && window.AnouarX.nativeStatus(" + quoted + ");", null));
    }

    private final class AnouarXBridge {
        @JavascriptInterface
        public void requestOpenDocument() {
            runOnUiThread(() -> launchOpenPicker());
        }

        @JavascriptInterface
        public void saveDocument(String json, String preferredName) {
            runOnUiThread(() -> launchSavePicker(json, preferredName));
        }
    }

    @Override
    protected void onDestroy() {
        pageReady = false;
        if (webView != null) {
            webView.removeJavascriptInterface("AnouarXBridge");
            webView.stopLoading();
            webView.loadUrl("about:blank");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
