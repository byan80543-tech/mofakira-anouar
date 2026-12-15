package com.anwar.anwarx;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.Settings;
import android.provider.OpenableColumns;
import android.app.KeyguardManager;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceResponse;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final int REQUEST_DEVICE_CREDENTIAL = 4100;
    private static final int REQUEST_DEVICE_SECURITY_SETTINGS = 4103;
    private static final int REQUEST_OPEN_DOCUMENT = 4101;
    private static final int REQUEST_SAVE_DOCUMENT = 4102;
    private static final int REQUEST_LIBRARY_IMPORT = 4104;
    private static final int REQUEST_LIBRARY_EXPORT = 4105;
    private static final int MAX_DOCUMENT_BYTES = 12 * 1024 * 1024;
    private static final String ASSET_ORIGIN = "https://appassets.androidplatform.net";
    public static final String EXTRA_OPEN_LIBRARY_ITEM_ID =
            "com.anwar.anwarx.extra.OPEN_LIBRARY_ITEM_ID";

    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private boolean pageReady = false;
    private boolean deviceAuthenticated = false;
    private boolean credentialPromptActive = false;
    private boolean skipNextPauseCleanup = false;
    private Uri pendingOpenUri;
    private String pendingLibraryItemId;
    private String pendingSaveJson;
    private byte[] pendingLibraryExportBytes;
    private String pendingLibraryExportName;
    private AnouarXLibraryStore libraryStore;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(27, 52, 72));
        getWindow().setNavigationBarColor(Color.rgb(244, 242, 236));
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().getDecorView().setBackgroundColor(Color.rgb(244, 242, 236));

        pendingLibraryItemId = validLibraryItemId(
                getIntent().getStringExtra(EXTRA_OPEN_LIBRARY_ITEM_ID));
        if (Intent.ACTION_VIEW.equals(getIntent().getAction())) {
            Uri incoming = getIntent().getData();
            if (pendingLibraryItemId == null) {
                pendingLibraryItemId = libraryItemIdFromUri(incoming);
            }
            if (pendingLibraryItemId == null) pendingOpenUri = incoming;
        }

        // Do not inflate the document viewer until Android itself has verified
        // the screen pattern, PIN or password. An in-app pattern is never used.
        requestSystemDeviceCredential();
    }

    private void requestSystemDeviceCredential() {
        if (isFinishing() || credentialPromptActive) return;
        KeyguardManager keyguard = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
        if (keyguard == null || !keyguard.isDeviceSecure()) {
            showDeviceLockRequired();
            return;
        }

        Intent credentialIntent = keyguard.createConfirmDeviceCredentialIntent(
                "فتح AnouarX",
                "تحقق من نمط أو PIN أو كلمة مرور قفل الهاتف للمتابعة"
        );
        if (credentialIntent == null) {
            showDeviceLockRequired();
            return;
        }
        credentialPromptActive = true;
        try {
            startActivityForResult(credentialIntent, REQUEST_DEVICE_CREDENTIAL);
        } catch (Exception error) {
            credentialPromptActive = false;
            showDeviceLockRequired();
        }
    }

    private void showDeviceLockRequired() {
        if (isFinishing()) return;
        new AlertDialog.Builder(this)
                .setTitle("يلزم قفل شاشة الهاتف")
                .setMessage("يستخدم AnouarX نمط Android الأصلي أو PIN أو كلمة مرور الهاتف. لا يعرض التطبيق شاشة نمط خاصة به، ولا يفتح الوثائق قبل تفعيل قفل الجهاز والتحقق منه.")
                .setCancelable(false)
                .setPositiveButton("إعداد قفل الهاتف", (dialog, which) -> {
                    try {
                        startActivityForResult(
                                new Intent(Settings.ACTION_SECURITY_SETTINGS),
                                REQUEST_DEVICE_SECURITY_SETTINGS
                        );
                    } catch (Exception error) {
                        Toast.makeText(this, "تعذّر فتح إعدادات الأمان.", Toast.LENGTH_LONG).show();
                        finish();
                    }
                })
                .setNegativeButton("إغلاق", (dialog, which) -> finish())
                .show();
    }

    /**
     * Only the exact HTTPS app-asset origin is trusted by this WebView.
     * User-info, alternate hosts and non-default ports are intentionally rejected.
     */
    private static boolean isTrustedAssetUrl(Uri url) {
        return url != null
                && "https".equalsIgnoreCase(url.getScheme())
                && "appassets.androidplatform.net".equalsIgnoreCase(url.getHost())
                && (url.getPort() == -1 || url.getPort() == 443)
                && url.getUserInfo() == null;
    }

    private static WebResourceResponse blockedResourceResponse(int statusCode, String reason) {
        return new WebResourceResponse(
                "text/plain",
                "UTF-8",
                statusCode,
                reason,
                java.util.Collections.emptyMap(),
                new ByteArrayInputStream(new byte[0])
        );
    }

    private void initializeDocumentViewer() {
        if (!deviceAuthenticated || webView != null || isFinishing()) return;
        if (libraryStore == null) libraryStore = AnouarXLibraryStore.getInstance(this);

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(239, 238, 233));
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
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!isTrustedAssetUrl(url)) {
                    return blockedResourceResponse(403, "Forbidden");
                }

                WebResourceResponse localResponse = assetLoader.shouldInterceptRequest(url);
                return localResponse != null
                        ? localResponse
                        : blockedResourceResponse(404, "Not Found");
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !isTrustedAssetUrl(request.getUrl());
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
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String libraryItemId = validLibraryItemId(
                intent.getStringExtra(EXTRA_OPEN_LIBRARY_ITEM_ID));
        if (libraryItemId == null && Intent.ACTION_VIEW.equals(intent.getAction())) {
            libraryItemId = libraryItemIdFromUri(intent.getData());
        }
        if (libraryItemId != null) {
            pendingOpenUri = null;
            pendingLibraryItemId = libraryItemId;
            deliverPendingOpen();
        } else if (Intent.ACTION_VIEW.equals(intent.getAction())) {
            pendingLibraryItemId = null;
            pendingOpenUri = intent.getData();
            deliverPendingOpen();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQUEST_DEVICE_CREDENTIAL) {
            credentialPromptActive = false;
            if (resultCode == RESULT_OK) {
                deviceAuthenticated = true;
                initializeDocumentViewer();
            } else {
                // Cancellation and failed attempts never fall through to the app.
                finish();
            }
            return;
        }

        if (requestCode == REQUEST_DEVICE_SECURITY_SETTINGS) {
            KeyguardManager keyguard = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            if (keyguard != null && keyguard.isDeviceSecure()) {
                requestSystemDeviceCredential();
            } else {
                showDeviceLockRequired();
            }
            return;
        }

        if (requestCode == REQUEST_OPEN_DOCUMENT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                pendingOpenUri = data.getData();
                deliverPendingOpen();
            } else {
                notifyPage("لم يتم اختيار وثيقة.");
            }
            return;
        }

        if (requestCode == REQUEST_LIBRARY_IMPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                Uri importUri = data.getData();
                new Thread(() -> {
                    byte[] bytes = null;
                    try {
                        bytes = readBounded(importUri);
                        JSONObject result = libraryStore.importDocument(bytes, resolveDisplayName(importUri));
                        boolean duplicate = result.optBoolean("duplicate", false);
                        boolean repaired = result.optBoolean("repaired", false);
                        runOnUiThread(() -> {
                            notifyLibraryChanged();
                            String message = repaired
                                    ? "كانت النسخة المحلية غير سليمة؛ أُصلحت من الملف السليم الذي استوردته دون المساس بالأصل."
                                    : duplicate
                                        ? "هذا العمل موجود بالفعل في مكتبتك المحلية؛ لم نكرر النسخة."
                                        : "أُضيف العمل إلى مكتبتك المحلية المشفرة بنجاح.";
                            notifyPage(message);
                            Toast.makeText(this, repaired ? "تم إصلاح النسخة المحلية" : duplicate ? "العمل موجود في المكتبة" : "أُضيف إلى مكتبة AnouarX", Toast.LENGTH_SHORT).show();
                        });
                    } catch (Exception error) {
                        String message = error.getMessage() == null
                                ? "تعذّر استيراد الوثيقة إلى المكتبة المحلية."
                                : error.getMessage();
                        runOnUiThread(() -> notifyPage(message));
                    } finally {
                        if (bytes != null) java.util.Arrays.fill(bytes, (byte) 0);
                    }
                }, "AnouarX-library-import").start();
            } else {
                notifyPage("أُلغي استيراد الوثيقة؛ لم تتغير المكتبة.");
            }
            return;
        }

        if (requestCode == REQUEST_LIBRARY_EXPORT) {
            byte[] bytes = pendingLibraryExportBytes;
            pendingLibraryExportBytes = null;
            pendingLibraryExportName = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null || bytes == null) {
                if (bytes != null) java.util.Arrays.fill(bytes, (byte) 0);
                notifyPage("أُلغي تصدير النسخة المشفّرة؛ بقيت نسخة المكتبة كما هي.");
                return;
            }
            Uri exportUri = data.getData();
            new Thread(() -> {
                try (OutputStream output = getContentResolver().openOutputStream(exportUri, "w")) {
                    if (output == null) throw new IllegalStateException("No output stream");
                    output.write(bytes);
                    output.flush();
                    runOnUiThread(() -> {
                        notifyPage("صُدّرت نسخة الوثيقة المشفّرة إلى الموقع الذي اخترته.");
                        Toast.makeText(this, "اكتمل تصدير الوثيقة", Toast.LENGTH_SHORT).show();
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> notifyPage("تعذّر تصدير النسخة المشفّرة. بقيت نسخة المكتبة المحلية دون تغيير."));
                } finally {
                    java.util.Arrays.fill(bytes, (byte) 0);
                }
            }, "AnouarX-library-save").start();
            return;
        }

        if (requestCode == REQUEST_SAVE_DOCUMENT) {
            String json = pendingSaveJson;
            pendingSaveJson = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null || json == null) {
                notifyPage("أُلغِي الحفظ؛ لم يتغير أي ملف موجود.");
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

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null && pageReady && deviceAuthenticated) {
            webView.post(() -> webView.evaluateJavascript(
                    "window.AnouarXLibrary && window.AnouarXLibrary.refresh();", null));
        }
    }

    @Override
    protected void onPause() {
        if (skipNextPauseCleanup) {
            skipNextPauseCleanup = false;
        } else if (webView != null && pageReady) {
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

    private void launchLibraryImportPicker() {
        Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType("*/*");
        pick.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivityForResult(pick, REQUEST_LIBRARY_IMPORT);
        } catch (Exception error) {
            notifyPage("تعذّر فتح منتقي الملفات لاستيراد العمل إلى المكتبة.");
        }
    }

    private void launchLibraryExport(String id) {
        if (libraryStore == null) {
            notifyPage("المكتبة المحلية غير جاهزة.");
            return;
        }
        new Thread(() -> {
            try {
                byte[] bytes = libraryStore.readDocument(id, false);
                String name = libraryStore.getExportFileName(id);
                runOnUiThread(() -> {
                    pendingLibraryExportBytes = bytes;
                    pendingLibraryExportName = name;
                    Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    create.addCategory(Intent.CATEGORY_OPENABLE);
                    create.setType(name.toLowerCase(java.util.Locale.ROOT).endsWith(".anwarx")
                            ? "application/vnd.anwar.paper+json"
                            : "application/vnd.anouarx.document+json");
                    create.putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(create, REQUEST_LIBRARY_EXPORT);
                    } catch (Exception error) {
                        pendingLibraryExportBytes = null;
                        pendingLibraryExportName = null;
                        java.util.Arrays.fill(bytes, (byte) 0);
                        notifyPage("تعذّر فتح نافذة تصدير الوثيقة.");
                    }
                });
            } catch (Exception error) {
                runOnUiThread(() -> notifyPage(error.getMessage() == null
                        ? "تعذّر قراءة النسخة المحلية للتصدير."
                        : error.getMessage()));
            }
        }, "AnouarX-library-export").start();
    }

    private void launchPrintDialog() {
        if (webView == null || !pageReady) {
            notifyPage("افتح وثيقة أولًا قبل الطباعة.");
            return;
        }
        try {
            PrintManager printManager = (PrintManager) getSystemService(PRINT_SERVICE);
            if (printManager == null) throw new IllegalStateException("Print service unavailable");
            String jobName = "AnouarX-document";
            PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(jobName);
            PrintAttributes attributes = new PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .setResolution(new PrintAttributes.Resolution("anwarx", "AnouarX", 300, 300))
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .build();
            skipNextPauseCleanup = true;
            printManager.print(jobName, adapter, attributes);
        } catch (Exception error) {
            skipNextPauseCleanup = false;
            notifyPage("تعذّر فتح نافذة الطباعة أو حفظ PDF.");
        }
    }

    private void launchSavePicker(String json, String preferredName) {
        if (json == null || json.getBytes(StandardCharsets.UTF_8).length > MAX_DOCUMENT_BYTES) {
            notifyPage("حجم الوثيقة يتجاوز الحد المسموح.");
            return;
        }
        try {
            JSONObject wrapper = new JSONObject(json);
            String format = wrapper.optString("format");
            boolean supportedFormat = "anouarx-document".equals(format)
                    || "anwar-paper-document".equals(format);
            if (!supportedFormat || wrapper.optInt("version", -1) != 1
                    || !wrapper.has("envelope")) {
                notifyPage("صيغة وثيقة AnouarX غير صالحة.");
                return;
            }
            if ("anouarx-document".equals(format)) {
                String id = wrapper.optString("id");
                String title = wrapper.optString("title");
                String kind = wrapper.optString("kind");
                if (id.length() < 16 || id.length() > 64 || title.trim().isEmpty()
                        || title.length() > 200 || !kind.matches("[A-Za-z][A-Za-z0-9-]{0,30}")
                        || !wrapper.has("createdAt") || !wrapper.has("updatedAt")) {
                    notifyPage("بيانات ملف AnouarX غير مكتملة.");
                    return;
                }
            }
        } catch (Exception invalid) {
            notifyPage("تعذّر التحقق من ملف AnouarX قبل حفظه.");
            return;
        }

        pendingSaveJson = json;
        String fileName = preferredName == null ? "AnouarX-document" : preferredName;
        fileName = fileName.replaceAll("[^\\p{L}\\p{N}._-]", "-");
        if (fileName.length() > 70) fileName = fileName.substring(0, 70);
        String lowerFileName = fileName.toLowerCase(java.util.Locale.ROOT);
        if (!lowerFileName.endsWith(".anouarx") && !lowerFileName.endsWith(".anwarx")) {
            fileName += ".anouarx";
        }

        Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        create.addCategory(Intent.CATEGORY_OPENABLE);
        create.setType("application/vnd.anouarx.document+json");
        create.putExtra(Intent.EXTRA_TITLE, fileName);
        try {
            startActivityForResult(create, REQUEST_SAVE_DOCUMENT);
        } catch (Exception error) {
            pendingSaveJson = null;
            notifyPage("تعذّر فتح نافذة حفظ الوثيقة.");
        }
    }

    private void deliverPendingOpen() {
        if (!pageReady || webView == null) return;
        if (pendingLibraryItemId != null) {
            String itemId = pendingLibraryItemId;
            pendingLibraryItemId = null;
            openLibraryDocument(itemId);
            return;
        }
        if (pendingOpenUri == null) return;
        Uri uri = pendingOpenUri;
        pendingOpenUri = null;
        try {
            byte[] bytes = readBounded(uri);
            String base64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
            String quoted = JSONObject.quote(base64);
            String quotedName = JSONObject.quote(resolveDisplayName(uri));
            webView.evaluateJavascript(
                    "window.AnouarX && window.AnouarX.receiveImportedFile(" + quoted + ", " + quotedName + ");", null);
        } catch (Exception error) {
            notifyPage("تعذّر قراءة الملف. اختر وثيقة .anouarx أو ملف .anwarx قديمًا ثم أعد المحاولة.");
        }
    }

    private String resolveDisplayName(Uri uri) {
        try (Cursor cursor = getContentResolver().query(
                uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameColumn = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (nameColumn >= 0) {
                    String displayName = cursor.getString(nameColumn);
                    if (displayName != null && !displayName.trim().isEmpty()) return displayName;
                }
            }
        } catch (Exception ignored) {
            // Some content providers do not expose a display name. Use the URI fallback below.
        }
        String fallback = uri == null ? null : uri.getLastPathSegment();
        return fallback == null || fallback.trim().isEmpty() ? "وثيقة AnouarX.anouarx" : fallback;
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

    private static String libraryItemIdFromUri(Uri uri) {
        if (uri == null
                || !"anouarx".equalsIgnoreCase(uri.getScheme())
                || !"open".equalsIgnoreCase(uri.getHost())
                || uri.getPathSegments() == null
                || uri.getPathSegments().size() != 1) {
            return null;
        }
        return validLibraryItemId(uri.getPathSegments().get(0));
    }

    private static String validLibraryItemId(String value) {
        if (value == null || !value.matches(
                "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) {
            return null;
        }
        return value;
    }

    private void openLibraryDocument(String id) {
        if (libraryStore == null) {
            notifyPage("المكتبة المحلية غير جاهزة.");
            return;
        }
        new Thread(() -> {
            try {
                byte[] bytes = libraryStore.readDocument(id, false);
                String base64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
                String quotedId = JSONObject.quote(id);
                String quotedBytes = JSONObject.quote(base64);
                String quotedName = JSONObject.quote(libraryStore.getExportFileName(id));
                java.util.Arrays.fill(bytes, (byte) 0);
                runOnUiThread(() -> {
                    if (webView == null || !pageReady) return;
                    webView.evaluateJavascript(
                            "window.AnouarX && window.AnouarX.receiveLibraryDocument("
                                    + quotedId + ", " + quotedBytes + ", " + quotedName + ");",
                            null
                    );
                });
            } catch (Exception error) {
                runOnUiThread(() -> notifyPage(error.getMessage() == null
                        ? "تعذّر فتح النسخة المحلية؛ لم نغيّر الملف."
                        : error.getMessage()));
            }
        }, "AnouarX-library-open").start();
    }

    private void notifyLibraryChanged() {
        if (webView == null || !pageReady) return;
        webView.post(() -> webView.evaluateJavascript(
                "window.AnouarX && window.AnouarX.libraryChanged();", null));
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
        public void requestLibraryImport() {
            runOnUiThread(() -> launchLibraryImportPicker());
        }

        @JavascriptInterface
        public String getLibraryIndex() {
            try {
                if (libraryStore == null) libraryStore = AnouarXLibraryStore.getInstance(MainActivity.this);
                return libraryStore.getIndex().toString();
            } catch (Exception error) {
                JSONObject result = new JSONObject();
                try {
                    result.put("error", error.getMessage() == null
                            ? "تعذّر قراءة فهرس المكتبة المشفر."
                            : error.getMessage());
                } catch (Exception ignored) {
                    // A fixed fallback JSON string is returned below.
                }
                return result.toString();
            }
        }

        @JavascriptInterface
        public void openLibraryDocument(String id) {
            runOnUiThread(() -> MainActivity.this.openLibraryDocument(id));
        }

        @JavascriptInterface
        public void updateLibraryMetadata(String id, String title, String category, String tagsJson, boolean favorite) {
            try {
                JSONArray tags = new JSONArray(tagsJson == null ? "[]" : tagsJson);
                libraryStore.updateMetadata(id, title, category, tags, favorite);
                notifyLibraryChanged();
                notifyPage("حُدّثت بيانات العمل في الفهرس المحلي المشفر.");
            } catch (Exception error) {
                notifyPage(error.getMessage() == null
                        ? "تعذّر تحديث بيانات العمل."
                        : error.getMessage());
            }
        }

        @JavascriptInterface
        public void updateLibraryPreview(String id, String title, String kind, String snippet) {
            try {
                libraryStore.updatePreview(id, title, kind, snippet);
                notifyLibraryChanged();
            } catch (Exception error) {
                notifyPage("تعذّر تحديث معاينة العمل في الفهرس المحلي.");
            }
        }

        @JavascriptInterface
        public void deleteLibraryDocument(String id) {
            try {
                libraryStore.removeDocument(id);
                notifyLibraryChanged();
                notifyPage("حُذفت نسخة هذا العمل من مكتبة AnouarX فقط؛ لم نحذف الأصل الذي اخترته للاستيراد.");
            } catch (Exception error) {
                notifyPage(error.getMessage() == null
                        ? "تعذّر حذف النسخة المحلية؛ لم نغيّر الملف الأصلي."
                        : error.getMessage());
            }
        }

        @JavascriptInterface
        public void exportLibraryDocument(String id) {
            runOnUiThread(() -> launchLibraryExport(id));
        }

        @JavascriptInterface
        public void printDocument() {
            runOnUiThread(() -> launchPrintDialog());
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
        pendingSaveJson = null;
        pendingOpenUri = null;
        if (pendingLibraryExportBytes != null) {
            java.util.Arrays.fill(pendingLibraryExportBytes, (byte) 0);
            pendingLibraryExportBytes = null;
        }
        pendingLibraryExportName = null;
        super.onDestroy();
    }
}
